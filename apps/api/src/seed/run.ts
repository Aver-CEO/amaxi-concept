/**
 * Заполняет ПУСТУЮ базу тестовыми данными для разработки.
 * Запуск: npm run db:seed. В production отказывается работать.
 */
import { fileURLToPath } from 'node:url'
import { count } from 'drizzle-orm'
import { loadConfig, loadDotEnvIfPresent } from '../config'
import { createDb, type Db } from '../db/client'
import { brands, categories, productAttributes, productOemNumbers, products, stockLevels } from '../db/schema'
import { buildDemoSeed } from './demo'

export async function seedDemo(db: Db): Promise<{ products: number }> {
  const [{ n }] = await db.select({ n: count() }).from(products)
  if (Number(n) > 0) throw new Error('В базе уже есть товары — тестовые данные не загружаются поверх существующих.')
  const s = buildDemoSeed()
  await db.transaction(async (tx) => {
    // сначала корневые категории, затем подкатегории (внешний ключ на parent_id)
    await tx.insert(categories).values(s.categories.filter((c) => !c.parentId))
    await tx.insert(categories).values(s.categories.filter((c) => c.parentId))
    await tx.insert(brands).values(s.brands)
    await tx.insert(products).values(s.products)
    await tx.insert(productOemNumbers).values(s.oem)
    await tx.insert(productAttributes).values(s.attributes)
    // начальные остатки без записи в журнал: это загрузка тестового состояния, а не складская операция
    await tx.insert(stockLevels).values(s.stock)
  })
  return { products: s.products.length }
}

async function main() {
  loadDotEnvIfPresent(fileURLToPath(new URL('../../.env', import.meta.url)))
  const cfg = loadConfig()
  if (cfg.NODE_ENV === 'production') throw new Error('Тестовые данные нельзя загружать в production.')
  const { db, close } = createDb(cfg.DATABASE_URL, 1)
  try {
    const r = await seedDemo(db)
    console.log(`Загружено тестовых товаров: ${r.products}`)
  } finally {
    await close()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
