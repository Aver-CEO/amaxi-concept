/**
 * Интеграционные тесты на PGlite (PostgreSQL 17 в WebAssembly, внутри процесса):
 * настоящие миграции, ограничения, триггеры, запросы каталога и складские транзакции.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { eq, sql } from 'drizzle-orm'
import { createTestDb } from '../test-utils/pglite'
import { seedDemo } from '../seed/run'
import { buildDemoSeed } from '../seed/demo'
import { createCatalogRepository } from '../catalog/repository'
import { productQuerySchema } from '../catalog/types'
import { createInventoryService } from '../inventory/service'
import { stockLevels, stockMovements, storageLocations, writeoffReasons } from './schema'
import type { Db } from './client'

let db: Db
let close: () => Promise<void>
const seed = buildDemoSeed()
const CABIN = seed.productId('t1015') // фильтр салонный угольный: магазин 14, склад 40
const COOLANT = seed.productId('t1005') // антифриз: магазин 5, склад 0
const q = (raw: Record<string, string>) => productQuerySchema.parse(raw)
let n = 0
const key = () => `test-key-${++n}-abcdef`

beforeAll(async () => {
  const t = await createTestDb()
  db = t.db
  close = t.close
  await seedDemo(db)
}, 60_000)
afterAll(async () => { await close?.() })

describe('миграции', () => {
  it('создают справочные данные', async () => {
    expect((await db.select().from(storageLocations)).map((l) => l.id).sort()).toEqual(['store', 'warehouse'])
    expect(await db.select().from(writeoffReasons)).toHaveLength(6)
  })
  it('сид не загружается повторно поверх данных', async () => {
    await expect(seedDemo(db)).rejects.toThrow(/уже есть товары/)
  })
})

describe('каталог (чтение)', () => {
  const repo = () => createCatalogRepository(db)

  it('дерево категорий с количеством товаров', async () => {
    const tree = await repo().listCategories()
    expect(tree).toHaveLength(8)
    expect(tree.reduce((s, c) => s + c.productCount, 0)).toBe(42)
    expect(tree.find((c) => c.slug === 'filters')).toMatchObject({ productCount: 6, children: expect.arrayContaining([expect.objectContaining({ slug: 'cabin-filter', productCount: 2 })]) })
  })

  it('поиск по артикулу, OEM, названию и бренду', async () => {
    expect((await repo().searchProducts(q({ q: 'tst-flt-oil' }))).total).toBe(2)
    expect((await repo().searchProducts(q({ q: 'T1015-0' }))).items.map((p) => p.article)).toContain('TST-FLT-CAB-C1')
    expect((await repo().searchProducts(q({ q: 'фильтр салонный' }))).total).toBe(2)
    expect((await repo().searchProducts(q({ q: 'NOPE-000' }))).total).toBe(0)
  })

  it('экранирует спецсимволы LIKE', async () => {
    expect((await repo().searchProducts(q({ q: '%' }))).total).toBe(0)
    expect((await repo().searchProducts(q({ q: '_' }))).total).toBe(0)
  })

  it('фильтры, сортировка и пагинация', async () => {
    const filters = await repo().searchProducts(q({ category: 'filters' }))
    expect(filters.total).toBe(6)
    expect(filters.items.every((p) => p.category.slug === 'filters')).toBe(true)
    expect((await repo().searchProducts(q({ subcategory: 'cabin-filter' }))).total).toBe(2)
    expect((await repo().searchProducts(q({ brand: 'Tempro' }))).items.every((p) => p.brand === 'Tempro')).toBe(true)
    const priced = await repo().searchProducts(q({ minPrice: '500', maxPrice: '600' }))
    expect(priced.items.every((p) => p.price.amountMinor >= 50_000 && p.price.amountMinor <= 60_000)).toBe(true)
    const inStock = await repo().searchProducts(q({ inStock: 'true', pageSize: '100' }))
    expect(inStock.total).toBe(41) // тормозной диск 240 мм — без остатка
    const asc = (await repo().searchProducts(q({ sort: 'price-asc', pageSize: '100' }))).items.map((p) => p.price.amountMinor)
    expect(asc).toEqual([...asc].sort((a, b) => a - b))
    const page2 = await repo().searchProducts(q({ page: '2', pageSize: '10' }))
    expect(page2).toMatchObject({ total: 42, page: 2, pageSize: 10 })
    expect(page2.items).toHaveLength(10)
  })

  it('карточка показывает только доступное количество по местам', async () => {
    const p = await repo().getProduct(CABIN)
    expect(p).toMatchObject({ article: 'TST-FLT-CAB-C1', category: { slug: 'filters' }, subcategory: { slug: 'cabin-filter' }, price: { amountMinor: 69_000, currency: 'RUB' }, compatibility: 'unknown' })
    expect(p!.availability).toEqual([{ locationId: 'store', name: 'Магазин', available: 14 }, { locationId: 'warehouse', name: 'Склад', available: 40 }])
    expect(JSON.stringify(p)).not.toMatch(/onHand|reserved/)
    expect(await repo().getProduct('00000000-0000-4000-8000-000000000000')).toBeNull()
  })

  it('доступность учитывает резерв', async () => {
    const oil = seed.productId('t1002') // магазин 6 (резерв 2), склад 24
    expect(await repo().getAvailability([oil])).toEqual([{ productId: oil, available: 28 }])
  })
})

describe('складские операции (транзакции)', () => {
  const inv = () => createInventoryService(db)
  const level = async (productId: string, loc: string) =>
    (await db.select().from(stockLevels).where(sql`${stockLevels.productId} = ${productId} and ${stockLevels.locationId} = ${loc}`))[0]

  it('сценарий приёмки: +10 на склад, перемещение 4 в магазин, история с остатками после операции', async () => {
    const r1 = await inv().perform({ type: 'receipt', productId: CABIN, locationId: 'warehouse', quantity: 10 }, { actorId: null, idempotencyKey: key() })
    expect(r1).toMatchObject({ ok: true, replayed: false })
    const r2 = await inv().perform({ type: 'transfer', productId: CABIN, from: 'warehouse', to: 'store', quantity: 4, comment: 'на витрину' }, { actorId: null, idempotencyKey: key() })
    expect(r2.ok).toBe(true)
    expect(await level(CABIN, 'warehouse')).toMatchObject({ onHand: 46, reserved: 0 })
    expect(await level(CABIN, 'store')).toMatchObject({ onHand: 18, reserved: 0 })
    const history = await inv().listMovements({ productId: CABIN })
    expect(history.map((m) => [m.type, m.quantity, m.fromOnHandAfter, m.toOnHandAfter])).toEqual([['transfer', 4, 46, 18], ['receipt', 10, null, 50]])
    expect(history[0].comment).toBe('на витрину')
  })

  it('не списывает больше доступного и ничего не меняет при ошибке', async () => {
    const before = await level(COOLANT, 'store')
    const r = await inv().perform({ type: 'writeoff', productId: COOLANT, locationId: 'store', quantity: 6, reasonCode: 'defect' }, { actorId: null, idempotencyKey: key() })
    expect(r).toMatchObject({ ok: false, code: 'RULE_VIOLATION' })
    expect(await level(COOLANT, 'store')).toEqual(before)
    expect(await inv().listMovements({ productId: COOLANT })).toHaveLength(0)
  })

  it('проверяет входные данные', async () => {
    const bad = [
      { type: 'transfer', productId: CABIN, from: 'store', to: 'store', quantity: 1 },
      { type: 'receipt', productId: CABIN, locationId: 'store', quantity: 2.5 },
      { type: 'receipt', productId: CABIN, locationId: 'store', quantity: -1 },
      { type: 'receipt', productId: CABIN, locationId: 'moon', quantity: 1 },
      { type: 'receipt', productId: 'not-a-uuid', locationId: 'store', quantity: 1 },
      { type: 'delete_everything', productId: CABIN },
    ]
    for (const cmd of bad) expect((await inv().perform(cmd, { actorId: null, idempotencyKey: key() })).ok, JSON.stringify(cmd)).toBe(false)
    expect((await inv().perform({ type: 'receipt', productId: CABIN, locationId: 'store', quantity: 1 }, { actorId: null, idempotencyKey: 'short' })).ok).toBe(false)
    expect(await inv().perform({ type: 'writeoff', productId: CABIN, locationId: 'store', quantity: 1, reasonCode: 'unknown' }, { actorId: null, idempotencyKey: key() }))
      .toMatchObject({ ok: false, code: 'VALIDATION_ERROR' })
    expect(await inv().perform({ type: 'receipt', productId: '00000000-0000-4000-8000-000000000000', locationId: 'store', quantity: 1 }, { actorId: null, idempotencyKey: key() }))
      .toMatchObject({ ok: false, code: 'NOT_FOUND' })
  })

  it('повтор запроса с тем же ключом не создаёт вторую операцию', async () => {
    const k = key()
    const cmd = { type: 'receipt', productId: COOLANT, locationId: 'warehouse', quantity: 3 } as const
    const a = await inv().perform(cmd, { actorId: null, idempotencyKey: k })
    const b = await inv().perform(cmd, { actorId: null, idempotencyKey: k })
    expect(a.ok && b.ok && a.movement.id === b.movement.id && b.replayed).toBe(true)
    expect(await level(COOLANT, 'warehouse')).toMatchObject({ onHand: 3 })
    expect(await inv().perform({ ...cmd, quantity: 4 }, { actorId: null, idempotencyKey: k })).toMatchObject({ ok: false, code: 'IDEMPOTENCY_CONFLICT' })
  })

  it('резерв не больше доступного, снятие не больше резерва', async () => {
    expect((await inv().perform({ type: 'reservation', productId: COOLANT, locationId: 'store', quantity: 6 }, { actorId: null, idempotencyKey: key() })).ok).toBe(false)
    expect((await inv().perform({ type: 'reservation', productId: COOLANT, locationId: 'store', quantity: 2 }, { actorId: null, idempotencyKey: key() })).ok).toBe(true)
    expect(await level(COOLANT, 'store')).toMatchObject({ onHand: 5, reserved: 2 })
    expect((await inv().perform({ type: 'writeoff', productId: COOLANT, locationId: 'store', quantity: 4, reasonCode: 'loss' }, { actorId: null, idempotencyKey: key() })).ok).toBe(false)
    expect((await inv().perform({ type: 'reservation_release', productId: COOLANT, locationId: 'store', quantity: 3 }, { actorId: null, idempotencyKey: key() })).ok).toBe(false)
    expect((await inv().perform({ type: 'reservation_release', productId: COOLANT, locationId: 'store', quantity: 2 }, { actorId: null, idempotencyKey: key() })).ok).toBe(true)
  })

  it('пачка одновременных списаний не уводит остаток в минус (PGlite выполняет их по очереди)', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () =>
      inv().perform({ type: 'writeoff', productId: COOLANT, locationId: 'store', quantity: 1, reasonCode: 'damage' }, { actorId: null, idempotencyKey: key() })))
    expect(results.filter((r) => r.ok)).toHaveLength(5)
    expect(results.filter((r) => !r.ok).every((r) => !r.ok && r.code === 'RULE_VIOLATION')).toBe(true)
    expect(await level(COOLANT, 'store')).toMatchObject({ onHand: 0, reserved: 0 })
  })
})

describe('защита на уровне базы данных', () => {
  it('CHECK запрещает отрицательный остаток и резерв больше остатка', async () => {
    await expect(db.update(stockLevels).set({ onHand: -1 }).where(eq(stockLevels.productId, CABIN))).rejects.toThrow()
    await expect(db.update(stockLevels).set({ reserved: 10_000 }).where(eq(stockLevels.productId, CABIN))).rejects.toThrow()
  })

  it('журнал движений нельзя изменить, удалить или очистить', async () => {
    await expect(db.update(stockMovements).set({ quantity: 999 })).rejects.toThrow()
    await expect(db.delete(stockMovements)).rejects.toThrow()
    await expect(db.execute(sql`truncate stock_movements`)).rejects.toThrow()
    expect((await db.select().from(stockMovements)).length).toBeGreaterThan(0)
  })

  it('CHECK запрещает перемещение в ту же точку и списание без причины даже при прямой вставке', async () => {
    await expect(db.insert(stockMovements).values({ productId: CABIN, type: 'transfer', fromLocationId: 'store', toLocationId: 'store', quantity: 1 })).rejects.toThrow()
    await expect(db.insert(stockMovements).values({ productId: CABIN, type: 'writeoff', fromLocationId: 'store', quantity: 1 })).rejects.toThrow()
    await expect(db.insert(stockMovements).values({ productId: CABIN, type: 'receipt', toLocationId: 'store', quantity: 0 })).rejects.toThrow()
  })
})
