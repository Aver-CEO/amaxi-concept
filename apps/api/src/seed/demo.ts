/**
 * Преобразование ТЕСТОВЫХ данных (@amaxi/demo-data) в строки БД.
 * Только для разработки: вымышленные товары, цены и остатки. Реальных клиентов здесь нет.
 */
import { createHash } from 'node:crypto'
import { normalizeCode } from '@amaxi/domain'
import { CATALOG_CATEGORIES, PRODUCTS, STOCK } from '@amaxi/demo-data'

/** Детерминированный UUID (формат v5) из строки: повторный сид даёт те же id. */
export function stableUuid(name: string): string {
  const h = createHash('sha1').update(`amaxi-demo:${name}`).digest()
  h[6] = (h[6] & 0x0f) | 0x50
  h[8] = (h[8] & 0x3f) | 0x80
  const x = h.subarray(0, 16).toString('hex')
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`
}

export function buildDemoSeed() {
  const categories = CATALOG_CATEGORIES.flatMap((c, i) => {
    const parentId = stableUuid(`category:${c.slug}`)
    return [
      { id: parentId, parentId: null as string | null, slug: c.slug, title: c.title, sort: i },
      ...c.subs.map((s, j) => ({ id: stableUuid(`category:${s.slug}`), parentId, slug: s.slug, title: s.title, sort: j })),
    ]
  })

  const brandNames = [...new Set(PRODUCTS.map((p) => p.brand))].sort()
  const brands = brandNames.map((name) => ({ id: stableUuid(`brand:${name}`), name }))

  const productId = (demoId: string) => stableUuid(`product:${demoId}`)

  const products = PRODUCTS.map((p) => ({
    id: productId(p.id),
    article: p.article,
    articleNorm: normalizeCode(p.article),
    brandId: stableUuid(`brand:${p.brand}`),
    categoryId: stableUuid(`category:${p.sub}`),
    name: p.name,
    description: p.description,
    priceMinor: p.price * 100,
    currency: 'RUB',
  }))

  const oem = PRODUCTS.flatMap((p) => p.oem.map((o) => ({ productId: productId(p.id), oem: o, oemNorm: normalizeCode(o) })))

  const attributes = PRODUCTS.flatMap((p) =>
    p.specs.filter(([k]) => k !== 'Бренд').map(([name, value], sort) => ({ productId: productId(p.id), name, value, sort })),
  )

  const stock = STOCK.map((s) => ({ productId: productId(s.productId), locationId: s.locationId, onHand: s.onHand, reserved: s.reserved }))

  return { categories, brands, products, oem, attributes, stock, productId }
}
