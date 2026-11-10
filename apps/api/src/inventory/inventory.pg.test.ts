/**
 * Настоящая параллельность на реальном PostgreSQL (несколько соединений).
 * Запускается, только если задан TEST_DATABASE_URL, и только для базы с именем на «_test»:
 * тест применяет миграции и пишет тестовые данные.
 *
 *   TEST_DATABASE_URL=postgres://amaxi:...@127.0.0.1:5432/amaxi_test npm test
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, count, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'
import { createDb, type Db } from '../db/client'
import { migrationsFolder } from '../db/migrate'
import { products, stockLevels } from '../db/schema'
import { seedDemo } from '../seed/run'
import { buildDemoSeed } from '../seed/demo'
import { createInventoryService } from './service'

const url = process.env.TEST_DATABASE_URL
const run = !!url

describe.skipIf(!run)('параллельные операции на реальном PostgreSQL', () => {
  let db: Db
  let close: () => Promise<void>
  const P = buildDemoSeed().productId('t1028') // тестовая щётка 600 мм
  let n = 0
  const key = () => `pg-${Date.now()}-${++n}-xxxxxxxx`

  beforeAll(async () => {
    if (!/\/[^/?]+_test(\?|$)/.test(url!)) throw new Error('TEST_DATABASE_URL должен указывать на базу с именем, оканчивающимся на _test')
    const pool = new pg.Pool({ connectionString: url, max: 1 })
    await migrate(drizzle(pool), { migrationsFolder: migrationsFolder() })
    await pool.end()
    const c = createDb(url!, 20)
    db = c.db
    close = c.close
    const [{ n: existing }] = await db.select({ n: count() }).from(products)
    if (Number(existing) === 0) await seedDemo(db)
  }, 60_000)
  afterAll(async () => { await close?.() })

  const level = async (loc: string) =>
    (await db.select().from(stockLevels).where(and(eq(stockLevels.productId, P), eq(stockLevels.locationId, loc))))[0]

  it('30 одновременных списаний по 1 шт. не уводят остаток в минус', async () => {
    const inv = createInventoryService(db)
    await inv.perform({ type: 'receipt', productId: P, locationId: 'store', quantity: 10 }, { actorId: null, idempotencyKey: key() })
    const start = (await level('store')).onHand - (await level('store')).reserved
    const res = await Promise.all(Array.from({ length: start + 20 }, () =>
      inv.perform({ type: 'writeoff', productId: P, locationId: 'store', quantity: 1, reasonCode: 'damage' }, { actorId: null, idempotencyKey: key() })))
    expect(res.filter((r) => r.ok)).toHaveLength(start)
    expect((await level('store')).onHand - (await level('store')).reserved).toBe(0)
  }, 60_000)

  it('встречные перемещения не создают взаимной блокировки и сохраняют сумму', async () => {
    const inv = createInventoryService(db)
    await inv.perform({ type: 'receipt', productId: P, locationId: 'store', quantity: 50 }, { actorId: null, idempotencyKey: key() })
    await inv.perform({ type: 'receipt', productId: P, locationId: 'warehouse', quantity: 50 }, { actorId: null, idempotencyKey: key() })
    const total = async () => (await level('store')).onHand + (await level('warehouse')).onHand
    const before = await total()
    const ops = Array.from({ length: 40 }, (_, i) =>
      inv.perform({ type: 'transfer', productId: P, from: i % 2 ? 'store' : 'warehouse', to: i % 2 ? 'warehouse' : 'store', quantity: 1 }, { actorId: null, idempotencyKey: key() }))
    const res = await Promise.all(ops)
    expect(res.every((r) => r.ok)).toBe(true)
    expect(await total()).toBe(before)
  }, 60_000)

  it('один ключ идемпотентности из параллельных запросов даёт ровно одну запись', async () => {
    const inv = createInventoryService(db)
    const k = key()
    const before = (await level('warehouse')).onHand
    const res = await Promise.all(Array.from({ length: 10 }, () =>
      inv.perform({ type: 'receipt', productId: P, locationId: 'warehouse', quantity: 1 }, { actorId: null, idempotencyKey: k })))
    expect(res.every((r) => r.ok)).toBe(true)
    expect(new Set(res.map((r) => r.ok && r.movement.id)).size).toBe(1)
    expect((await level('warehouse')).onHand).toBe(before + 1)
  }, 60_000)
})
