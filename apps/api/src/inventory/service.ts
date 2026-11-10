/**
 * Складские операции на PostgreSQL.
 *
 * Каждая операция — одна транзакция:
 *   1) повтор по ключу идемпотентности возвращает уже записанную операцию;
 *   2) строки остатков блокируются SELECT … FOR UPDATE в фиксированном порядке (location_id),
 *      поэтому встречные перемещения не создают взаимной блокировки, а параллельные
 *      списания видят актуальные числа;
 *   3) правила проверяет та же функция applyOperation(), что и в демо (пакет @amaxi/domain);
 *   4) CHECK-ограничения БД — последняя линия защиты от отрицательных остатков.
 *
 * HTTP-маршрутов для этих операций пока НЕТ: они будут открыты только вместе с авторизацией
 * сотрудников и проверкой ролей (следующий этап).
 */
import { and, asc, desc, eq, inArray, lt, sql } from 'drizzle-orm'
import { z } from 'zod'
import { applyOperation, type LocationId, type Operation } from '@amaxi/domain'
import type { Db } from '../db/client'
import { products, stockLevels, stockMovements, storageLocations, writeoffReasons } from '../db/schema'

// ---------- Проверка входных данных ----------

const locationId = z.enum(['store', 'warehouse'])
const quantity = z.number().int('количество — целое число').min(1, 'количество не меньше 1').max(1_000_000)
const comment = z.string().trim().max(500).optional()
const productId = z.uuid()

export const stockCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('receipt'), productId, locationId, quantity, comment }),
  z.object({ type: z.literal('writeoff'), productId, locationId, quantity, reasonCode: z.string().regex(/^[a-z_]{2,32}$/), comment }),
  z.object({ type: z.literal('transfer'), productId, from: locationId, to: locationId, quantity, comment })
    .refine((v) => v.from !== v.to, { message: 'Место отправления и назначения должны различаться', path: ['to'] }),
  z.object({ type: z.literal('reservation'), productId, locationId, quantity, comment }),
  z.object({ type: z.literal('reservation_release'), productId, locationId, quantity, comment }),
])
export type StockCommand = z.infer<typeof stockCommandSchema>

export const idempotencyKeySchema = z.string().regex(/^[A-Za-z0-9_-]{8,128}$/, 'ключ идемпотентности: 8–128 символов [A-Za-z0-9_-]')

export type StockMovementRow = typeof stockMovements.$inferSelect

export type StockOperationResult =
  | { ok: true; movement: StockMovementRow; replayed: boolean }
  | { ok: false; code: 'VALIDATION_ERROR' | 'NOT_FOUND' | 'RULE_VIOLATION' | 'IDEMPOTENCY_CONFLICT' | 'CONCURRENT_CONFLICT'; message: string }

const involved = (c: StockCommand): LocationId[] =>
  c.type === 'transfer' ? [c.from, c.to] : [c.locationId]

function toDomainOp(c: StockCommand): Operation {
  switch (c.type) {
    case 'transfer': return { type: 'transfer', productId: c.productId, from: c.from, to: c.to, quantity: c.quantity, comment: c.comment }
    case 'writeoff': return { type: 'writeoff', productId: c.productId, locationId: c.locationId, quantity: c.quantity, reason: c.reasonCode, comment: c.comment }
    default: return { type: c.type, productId: c.productId, locationId: c.locationId, quantity: c.quantity, comment: c.comment }
  }
}

/** Совпадает ли сохранённая операция с повторно присланной командой. */
function sameCommand(m: StockMovementRow, c: StockCommand): boolean {
  if (m.productId !== c.productId || m.type !== c.type || m.quantity !== c.quantity) return false
  if (c.type === 'transfer') return m.fromLocationId === c.from && m.toLocationId === c.to
  if (c.type === 'receipt') return m.toLocationId === c.locationId
  return m.fromLocationId === c.locationId
}

const pgCode = (e: unknown): string | undefined => {
  const err = e as { code?: string; cause?: { code?: string } }
  return err?.code ?? err?.cause?.code
}

class Abort extends Error {
  constructor(readonly result: Extract<StockOperationResult, { ok: false }>) { super(result.message) }
}

export function createInventoryService(db: Db) {
  async function findByKey(key: string) {
    const [m] = await db.select().from(stockMovements).where(eq(stockMovements.idempotencyKey, key)).limit(1)
    return m
  }

  return {
    /**
     * Выполнить складскую операцию.
     * @param actorId сотрудник (staff_users.id); null — системная операция (например, импорт)
     */
    async perform(input: unknown, opts: { actorId: string | null; idempotencyKey: string }): Promise<StockOperationResult> {
      const parsed = stockCommandSchema.safeParse(input)
      if (!parsed.success) return { ok: false, code: 'VALIDATION_ERROR', message: parsed.error.issues.map((i) => i.message).join('; ') }
      const key = idempotencyKeySchema.safeParse(opts.idempotencyKey)
      if (!key.success) return { ok: false, code: 'VALIDATION_ERROR', message: key.error.issues[0].message }
      const cmd = parsed.data
      const locs = [...new Set(involved(cmd))].sort() // фиксированный порядок блокировок

      try {
        const movement = await db.transaction(async (tx) => {
          // 1. Идемпотентность
          const [existing] = await tx.select().from(stockMovements).where(eq(stockMovements.idempotencyKey, key.data)).limit(1)
          if (existing) {
            if (!sameCommand(existing, cmd)) throw new Abort({ ok: false, code: 'IDEMPOTENCY_CONFLICT', message: 'Ключ идемпотентности уже использован для другой операции' })
            return { row: existing, replayed: true }
          }

          // 2. Товар, места хранения, причина
          const [product] = await tx.select({ id: products.id }).from(products).where(and(eq(products.id, cmd.productId), eq(products.isActive, true))).limit(1)
          if (!product) throw new Abort({ ok: false, code: 'NOT_FOUND', message: 'Товар не найден' })
          const known = await tx.select({ id: storageLocations.id }).from(storageLocations).where(inArray(storageLocations.id, locs))
          if (known.length !== locs.length) throw new Abort({ ok: false, code: 'NOT_FOUND', message: 'Место хранения не найдено' })
          if (cmd.type === 'writeoff') {
            const [reason] = await tx.select().from(writeoffReasons).where(and(eq(writeoffReasons.code, cmd.reasonCode), eq(writeoffReasons.isActive, true))).limit(1)
            if (!reason) throw new Abort({ ok: false, code: 'VALIDATION_ERROR', message: 'Неизвестная причина списания' })
          }

          // 3. Строки остатков должны существовать, затем блокируем их
          await tx.insert(stockLevels).values(locs.map((l) => ({ productId: cmd.productId, locationId: l }))).onConflictDoNothing()
          const locked = await tx.select().from(stockLevels)
            .where(and(eq(stockLevels.productId, cmd.productId), inArray(stockLevels.locationId, locs)))
            .orderBy(asc(stockLevels.locationId))
            .for('update')

          // 4. Бизнес-правила — общая чистая функция из @amaxi/domain
          const state = {
            schemaVersion: 1,
            stock: locked.map((l) => ({ productId: l.productId, locationId: l.locationId as LocationId, onHand: l.onHand, reserved: l.reserved })),
            movements: [],
            productEdits: {},
          }
          const res = applyOperation(state, toDomainOp(cmd), { now: new Date().toISOString(), id: 'pending', actor: opts.actorId ?? 'system', knownProductIds: new Set([cmd.productId]) })
          if (!res.ok) throw new Abort({ ok: false, code: 'RULE_VIOLATION', message: res.error })

          // 5. Запись новых остатков и журнала
          const after = new Map(res.state.stock.map((s) => [s.locationId, s]))
          for (const l of locs) {
            const s = after.get(l)!
            await tx.update(stockLevels)
              .set({ onHand: s.onHand, reserved: s.reserved, updatedAt: sql`now()` })
              .where(and(eq(stockLevels.productId, cmd.productId), eq(stockLevels.locationId, l)))
          }
          const m = res.movement
          const from = m.fromLocationId ? after.get(m.fromLocationId) : undefined
          const to = m.toLocationId ? after.get(m.toLocationId) : undefined
          const [row] = await tx.insert(stockMovements).values({
            productId: cmd.productId,
            type: m.type,
            fromLocationId: m.fromLocationId ?? null,
            toLocationId: m.toLocationId ?? null,
            quantity: m.quantity,
            fromOnHandAfter: from?.onHand ?? null,
            fromReservedAfter: from?.reserved ?? null,
            toOnHandAfter: to?.onHand ?? null,
            toReservedAfter: to?.reserved ?? null,
            reasonCode: cmd.type === 'writeoff' ? cmd.reasonCode : null,
            comment: cmd.comment || null,
            actorId: opts.actorId,
            idempotencyKey: key.data,
          }).returning()
          return { row, replayed: false }
        })
        return { ok: true, movement: movement.row, replayed: movement.replayed }
      } catch (e) {
        if (e instanceof Abort) return e.result
        const code = pgCode(e)
        if (code === '23505') {
          // Параллельный запрос с тем же ключом успел записаться первым — возвращаем его результат.
          const existing = await findByKey(key.data)
          if (existing) return sameCommand(existing, cmd)
            ? { ok: true, movement: existing, replayed: true }
            : { ok: false, code: 'IDEMPOTENCY_CONFLICT', message: 'Ключ идемпотентности уже использован для другой операции' }
        }
        if (code === '23514' || code === '40001' || code === '40P01') {
          return { ok: false, code: 'CONCURRENT_CONFLICT', message: 'Остатки изменились во время операции, повторите попытку' }
        }
        throw e
      }
    },

    /** Полные остатки по местам (служебные данные — только для будущих маршрутов админки). */
    async getStock(productIdValue: string) {
      return db.select().from(stockLevels).where(eq(stockLevels.productId, productIdValue)).orderBy(asc(stockLevels.locationId))
    },

    /** Журнал движений, новые сверху; пагинация по id (курсор). */
    async listMovements(filter: { productId?: string; type?: StockMovementRow['type']; beforeId?: number; limit?: number } = {}) {
      const limit = Math.min(Math.max(filter.limit ?? 50, 1), 200)
      const conds = [
        filter.productId ? eq(stockMovements.productId, filter.productId) : undefined,
        filter.type ? eq(stockMovements.type, filter.type) : undefined,
        filter.beforeId ? lt(stockMovements.id, filter.beforeId) : undefined,
      ].filter((c): c is NonNullable<typeof c> => !!c)
      return db.select().from(stockMovements).where(conds.length ? and(...conds) : undefined).orderBy(desc(stockMovements.id)).limit(limit)
    },
  }
}

export type InventoryService = ReturnType<typeof createInventoryService>
