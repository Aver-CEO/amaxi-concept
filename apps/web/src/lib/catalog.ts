import { CATALOG_CATEGORIES, type Product } from '../data/products'
import { getProducts, inventoryStore } from './store'
import { LOCATIONS, availableOf, totalAvailable, type StockLevel, type InventoryService } from '@amaxi/domain'
import { isApiCatalog } from '../catalog/mode'
import { remoteCatalog } from '../catalog/remote'

export const fmtPrice = (n: number) => `${n.toLocaleString('ru-RU')} ₽`

/**
 * Товар по id. Режим demo - локальный каталог (тестовые данные + правки админки).
 * Режим api - кэш серверного каталога: незнакомый id ставится в загрузку, до ответа возвращается undefined
 * (см. productState, чтобы отличить «загружается» от «нет в каталоге»).
 */
export const getProduct = (id: string): Product | undefined => (isApiCatalog ? remoteCatalog.get(id) : getProducts().find((p) => p.id === id))
export const getCategory = (slug?: string | null) => CATALOG_CATEGORIES.find((c) => c.slug === slug)
export const getSub = (cat?: string | null, sub?: string | null) => getCategory(cat)?.subs.find((s) => s.slug === sub)

/** В режиме api - доступное количество по местам (физический остаток и резерв публично не отдаются). */
export const stockOf = (id: string): StockLevel[] =>
  isApiCatalog ? remoteCatalog.levels(id) : inventoryStore.getState().stock.filter((s) => s.productId === id)
export const availableQty = (id: string) => (isApiCatalog ? remoteCatalog.available(id) : totalAvailable(stockOf(id)))

export type ProductState = 'ready' | 'pending' | 'missing'

/** ready - товар известен; pending - загружается с сервера или сервер временно недоступен; missing - товара нет в каталоге. */
export function productState(id: string): ProductState {
  if (getProduct(id)) return 'ready'
  return isApiCatalog && !remoteCatalog.isMissing(id) ? 'pending' : 'missing'
}

/**
 * Демонстрационная реализация чтения остатков. Мутаций нет намеренно:
 * резервирование и перемещения появятся только в серверной системе.
 */
export const demoInventory: Pick<InventoryService, 'getStock' | 'listMovements'> = {
  getStock: async (id) => stockOf(id),
  listMovements: async () => [],
}

export { LOCATIONS, availableOf }

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[\s\-_./]+/g, '')

/** Поиск по артикулу, OEM-номеру и названию. Пустая строка - все товары. */
export function matchesQuery(p: Product, q: string): boolean {
  const n = norm(q)
  if (!n) return true
  const words = q.toLowerCase().replace(/ё/g, 'е').split(/\s+/).filter(Boolean)
  const hay = norm(`${p.article} ${p.oem.join(' ')} ${p.name} ${p.brand}`)
  return norm(p.article).includes(n) || p.oem.some((o) => norm(o).includes(n)) || words.every((w) => hay.includes(norm(w)))
}

export type SortKey = 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc'

export type CatalogQuery = {
  q: string
  cat: string
  sub: string
  brands: string[]
  min: number | null
  max: number | null
  inStock: boolean
  sort: SortKey
  view: 'grid' | 'list'
}

export function filterProducts(f: CatalogQuery): Product[] {
  const list = getProducts().filter(
    (p) =>
      (!f.cat || p.category === f.cat) &&
      (!f.sub || p.sub === f.sub) &&
      (!f.brands.length || f.brands.includes(p.brand)) &&
      (f.min === null || p.price >= f.min) &&
      (f.max === null || p.price <= f.max) &&
      (!f.inStock || availableQty(p.id) > 0) &&
      matchesQuery(p, f.q),
  )
  const cmp: Record<SortKey, (a: Product, b: Product) => number> = {
    'name-asc': (a, b) => a.name.localeCompare(b.name, 'ru'),
    'name-desc': (a, b) => b.name.localeCompare(a.name, 'ru'),
    'price-asc': (a, b) => a.price - b.price || a.name.localeCompare(b.name, 'ru'),
    'price-desc': (a, b) => b.price - a.price || a.name.localeCompare(b.name, 'ru'),
  }
  return list.sort(cmp[f.sort])
}

export function parseQuery(search: string): CatalogQuery {
  const p = new URLSearchParams(search)
  const num = (k: string) => { const v = p.get(k); if (v === null || v.trim() === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null }
  const sort = p.get('sort') as SortKey | null
  return {
    q: p.get('q') ?? '',
    cat: getCategory(p.get('cat')) ? p.get('cat')! : '',
    sub: p.get('sub') ?? '',
    brands: (p.get('brand') ?? '').split(',').filter(Boolean),
    min: num('min'),
    max: num('max'),
    inStock: p.get('stock') === '1',
    sort: sort && ['name-asc', 'name-desc', 'price-asc', 'price-desc'].includes(sort) ? sort : 'name-asc',
    view: p.get('view') === 'list' ? 'list' : 'grid',
  }
}

export function buildSearch(f: Partial<CatalogQuery>): string {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  if (f.cat) p.set('cat', f.cat)
  if (f.cat && f.sub) p.set('sub', f.sub)
  if (f.brands?.length) p.set('brand', f.brands.join(','))
  if (f.min !== null && f.min !== undefined) p.set('min', String(f.min))
  if (f.max !== null && f.max !== undefined) p.set('max', String(f.max))
  if (f.inStock) p.set('stock', '1')
  if (f.sort && f.sort !== 'name-asc') p.set('sort', f.sort)
  if (f.view === 'list') p.set('view', 'list')
  const s = p.toString()
  return s ? `?${s}` : ''
}

export const catalogUrl = (f: Partial<CatalogQuery>) => `/catalog${buildSearch(f)}`
