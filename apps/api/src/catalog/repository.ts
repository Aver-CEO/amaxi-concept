import { and, asc, count, desc, eq, gte, ilike, inArray, like, lte, or, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { normalizeCode } from '@amaxi/domain'
import type { Db } from '../db/client'
import { brands, categories, productAttributes, productOemNumbers, products, stockLevels, storageLocations } from '../db/schema'
import type { CatalogRepository, CategoryNode, ProductDetail, ProductListItem, ProductQuery } from './types'

const parent = alias(categories, 'parent_category')

/** Экранирование спецсимволов LIKE: пользовательский ввод не должен становиться шаблоном. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`)

/**
 * Доступно к продаже = Σ max(физ. остаток − резерв, 0) по местам, откуда разрешена продажа.
 * Ссылка на products.id задана явно с именем таблицы: в запросах без JOIN Drizzle выводит
 * столбец без префикса ("id"), и внутри подзапроса он связался бы с loc.id.
 */
const PRODUCTS_ID = sql.raw('"products"."id"')
const availableExpr = sql<number>`coalesce((
  select sum(greatest(sl.on_hand - sl.reserved, 0))
  from ${stockLevels} sl join ${storageLocations} loc on loc.id = sl.location_id
  where sl.product_id = ${PRODUCTS_ID} and loc.is_sellable
), 0)::int`

const listColumns = {
  id: products.id,
  article: products.article,
  name: products.name,
  brand: brands.name,
  catSlug: categories.slug,
  catTitle: categories.title,
  parentSlug: parent.slug,
  parentTitle: parent.title,
  priceMinor: products.priceMinor,
  currency: products.currency,
  available: availableExpr,
}

type ListRow = {
  id: string; article: string; name: string; brand: string; catSlug: string; catTitle: string
  parentSlug: string | null; parentTitle: string | null; priceMinor: number; currency: string; available: number
}

function toListItem(r: ListRow): ProductListItem {
  const leaf = { slug: r.catSlug, title: r.catTitle }
  return {
    id: r.id,
    article: r.article,
    name: r.name,
    brand: r.brand,
    category: r.parentSlug ? { slug: r.parentSlug, title: r.parentTitle! } : leaf,
    subcategory: r.parentSlug ? leaf : null,
    price: { amountMinor: Number(r.priceMinor), currency: r.currency },
    available: Number(r.available),
  }
}

function searchConditions(q: ProductQuery): SQL[] {
  const conds: SQL[] = [eq(products.isActive, true)]
  if (q.category) conds.push(or(eq(categories.slug, q.category), eq(parent.slug, q.category))!)
  if (q.subcategory) conds.push(eq(categories.slug, q.subcategory))
  if (q.brand?.length) conds.push(inArray(brands.name, q.brand))
  if (q.minPrice !== undefined) conds.push(gte(products.priceMinor, q.minPrice * 100))
  if (q.maxPrice !== undefined) conds.push(lte(products.priceMinor, q.maxPrice * 100))
  if (q.inStock) conds.push(sql`${availableExpr} > 0`)
  if (q.q) {
    const parts: SQL[] = []
    const code = normalizeCode(q.q)
    if (code.length >= 2) {
      const pattern = `%${escapeLike(code)}%`
      parts.push(like(products.articleNorm, pattern))
      parts.push(sql`exists (select 1 from ${productOemNumbers} o where o.product_id = ${PRODUCTS_ID} and o.oem_norm like ${pattern})`)
    }
    const words = q.q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)
    if (words.length) {
      parts.push(and(...words.map((w) => or(ilike(products.name, `%${escapeLike(w)}%`), ilike(brands.name, `%${escapeLike(w)}%`))!))!)
    }
    conds.push(or(...parts)!)
  }
  return conds
}

export function createCatalogRepository(db: Db): CatalogRepository {
  return {
    async listCategories() {
      const rows = await db
        .select({ id: categories.id, parentId: categories.parentId, slug: categories.slug, title: categories.title, sort: categories.sort })
        .from(categories)
        .orderBy(asc(categories.sort), asc(categories.title))
      const counts = await db
        .select({ categoryId: products.categoryId, n: count() })
        .from(products)
        .where(eq(products.isActive, true))
        .groupBy(products.categoryId)
      const own = new Map(counts.map((c) => [c.categoryId, Number(c.n)]))
      const nodes = new Map<string, CategoryNode>(rows.map((r) => [r.id, { id: r.id, slug: r.slug, title: r.title, productCount: own.get(r.id) ?? 0, children: [] }]))
      const roots: CategoryNode[] = []
      for (const r of rows) {
        const node = nodes.get(r.id)!
        const p = r.parentId ? nodes.get(r.parentId) : undefined
        if (p) p.children.push(node)
        else roots.push(node)
      }
      const total = (n: CategoryNode): number => (n.productCount += n.children.reduce((s, c) => s + total(c), 0))
      roots.forEach(total)
      return roots
    },

    async searchProducts(q) {
      const where = and(...searchConditions(q))
      const order =
        q.sort === 'price-asc' ? [asc(products.priceMinor), asc(products.name)]
        : q.sort === 'price-desc' ? [desc(products.priceMinor), asc(products.name)]
        : q.sort === 'name-desc' ? [desc(products.name)]
        : [asc(products.name)]

      const base = () =>
        db.select(listColumns).from(products)
          .innerJoin(brands, eq(brands.id, products.brandId))
          .innerJoin(categories, eq(categories.id, products.categoryId))
          .leftJoin(parent, eq(parent.id, categories.parentId))

      const [rows, [{ total }]] = await Promise.all([
        base().where(where).orderBy(...order, asc(products.id)).limit(q.pageSize).offset((q.page - 1) * q.pageSize),
        db.select({ total: count() }).from(products)
          .innerJoin(brands, eq(brands.id, products.brandId))
          .innerJoin(categories, eq(categories.id, products.categoryId))
          .leftJoin(parent, eq(parent.id, categories.parentId))
          .where(where),
      ])
      return { items: (rows as ListRow[]).map(toListItem), total: Number(total), page: q.page, pageSize: q.pageSize }
    },

    async getProduct(id) {
      const [row] = await db
        .select({ ...listColumns, description: products.description })
        .from(products)
        .innerJoin(brands, eq(brands.id, products.brandId))
        .innerJoin(categories, eq(categories.id, products.categoryId))
        .leftJoin(parent, eq(parent.id, categories.parentId))
        .where(and(eq(products.id, id), eq(products.isActive, true)))
        .limit(1)
      if (!row) return null

      const [oem, attrs, places] = await Promise.all([
        db.select({ oem: productOemNumbers.oem }).from(productOemNumbers).where(eq(productOemNumbers.productId, id)).orderBy(asc(productOemNumbers.oem)),
        db.select({ name: productAttributes.name, value: productAttributes.value }).from(productAttributes)
          .where(eq(productAttributes.productId, id)).orderBy(asc(productAttributes.sort), asc(productAttributes.name)),
        db.select({
          locationId: storageLocations.id,
          name: storageLocations.name,
          available: sql<number>`coalesce(greatest(${stockLevels.onHand} - ${stockLevels.reserved}, 0), 0)::int`,
        })
          .from(storageLocations)
          .leftJoin(stockLevels, and(eq(stockLevels.locationId, storageLocations.id), eq(stockLevels.productId, id)))
          .where(eq(storageLocations.isSellable, true))
          .orderBy(asc(storageLocations.sort)),
      ])

      const detail: ProductDetail = {
        ...toListItem(row as ListRow),
        description: row.description,
        oem: oem.map((o) => o.oem),
        attributes: attrs,
        availability: places.map((p) => ({ ...p, available: Number(p.available) })),
        compatibility: 'unknown',
      }
      return detail
    },

    async getAvailability(ids) {
      const rows = await db
        .select({ productId: products.id, available: availableExpr })
        .from(products)
        .where(and(inArray(products.id, ids), eq(products.isActive, true)))
      return rows.map((r) => ({ productId: r.productId, available: Number(r.available) }))
    },
  }
}
