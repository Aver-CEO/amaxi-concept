/**
 * HTTP-клиент публичного API каталога (apps/api, маршруты /api/catalog/*).
 * Типы ответов продублированы из apps/api/src/catalog/types.ts: сайт не зависит от пакета API.
 * Все запросы - только чтение; ключей и секретов здесь нет.
 */

export type ApiMoney = { amountMinor: number; currency: string }
export type ApiCategoryRef = { slug: string; title: string }

export type ApiProductListItem = {
  id: string
  article: string
  name: string
  brand: string
  category: ApiCategoryRef
  subcategory: ApiCategoryRef | null
  price: ApiMoney
  available: number
}

export type ApiProductDetail = ApiProductListItem & {
  description: string
  oem: string[]
  attributes: { name: string; value: string }[]
  availability: { locationId: string; name: string; available: number }[]
  compatibility: 'unknown'
}

export type ApiCategoryNode = { id: string; slug: string; title: string; productCount: number; children: ApiCategoryNode[] }
export type ApiProductPage = { items: ApiProductListItem[]; total: number; page: number; pageSize: number }
export type ApiFacets = { brands: { name: string; count: number }[]; price: { min: number; max: number } | null }

export type SearchParams = {
  q?: string
  category?: string
  subcategory?: string
  brands?: string[]
  minPrice?: number | null
  maxPrice?: number | null
  inStock?: boolean
  sort?: string
  page?: number
  pageSize?: number
}

export const API_BASE = '/api/catalog'
/** Размер страницы выдачи каталога (сервер допускает до 100). */
export const PAGE_SIZE = 24
/** Ограничения серверной проверки параметров (apps/api/src/catalog/types.ts). */
const MAX_QUERY = 100
const MAX_BRANDS = 20
const MAX_AVAILABILITY_IDS = 100

/** Строка запроса для /products и /facets. Значения по умолчанию не передаются - адреса короче и кэшируются одинаково. */
export function searchQuery(p: SearchParams): string {
  const u = new URLSearchParams()
  const q = p.q?.trim().slice(0, MAX_QUERY)
  if (q) u.set('q', q)
  if (p.category) u.set('category', p.category)
  if (p.subcategory) u.set('subcategory', p.subcategory)
  if (p.brands?.length) u.set('brand', p.brands.slice(0, MAX_BRANDS).join(','))
  if (p.minPrice != null) u.set('minPrice', String(p.minPrice))
  if (p.maxPrice != null) u.set('maxPrice', String(p.maxPrice))
  if (p.inStock) u.set('inStock', 'true')
  if (p.sort && p.sort !== 'name-asc') u.set('sort', p.sort)
  if (p.page && p.page > 1) u.set('page', String(p.page))
  if (p.pageSize) u.set('pageSize', String(p.pageSize))
  const s = u.toString()
  return s ? `?${s}` : ''
}

export class CatalogApiError extends Error {
  constructor(message: string, readonly status: number | null, readonly code?: string) {
    super(message)
    this.name = 'CatalogApiError'
  }
  /** Товара нет (404) или идентификатор не принят сервером (400): повторять запрос бессмысленно. */
  get notFound() { return this.status === 404 || this.status === 400 }
}

export const isAbort = (e: unknown) => e instanceof Error && e.name === 'AbortError'

/** Человекочитаемое сообщение для интерфейса (без адресов сервера и технических деталей). */
export function describeError(e: unknown): string {
  if (e instanceof CatalogApiError) return e.status === null ? 'Нет связи с сервером каталога. Проверьте подключение и повторите.' : e.message
  return 'Каталог временно недоступен. Повторите попытку позже.'
}

export type Fetcher = (url: string, init?: { signal?: AbortSignal }) => Promise<Response>

export function createCatalogApi(fetcher: Fetcher = (url, init) => fetch(url, init)) {
  async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
    let res: Response
    try {
      res = await fetcher(url, { signal })
    } catch (e) {
      if (isAbort(e)) throw e
      throw new CatalogApiError('Нет связи с сервером каталога', null)
    }
    if (!res.ok) {
      let code: string | undefined
      let message = `Сервер каталога ответил ошибкой ${res.status}`
      try {
        const body = (await res.json()) as { error?: { code?: string; message?: string } }
        code = body?.error?.code
        if (typeof body?.error?.message === 'string') message = body.error.message
      } catch { /* тело не JSON - оставляем общее сообщение */ }
      throw new CatalogApiError(message, res.status, code)
    }
    return (await res.json()) as T
  }

  return {
    categories: (signal?: AbortSignal) => getJson<{ items: ApiCategoryNode[] }>(`${API_BASE}/categories`, signal).then((r) => r.items),
    products: (p: SearchParams, signal?: AbortSignal) => getJson<ApiProductPage>(`${API_BASE}/products${searchQuery(p)}`, signal),
    product: (id: string, signal?: AbortSignal) => getJson<ApiProductDetail>(`${API_BASE}/products/${encodeURIComponent(id)}`, signal),
    facets: (p: Pick<SearchParams, 'category' | 'subcategory'>, signal?: AbortSignal) => getJson<ApiFacets>(`${API_BASE}/facets${searchQuery(p)}`, signal),
    /** Доступное количество для списка товаров; сервер принимает не больше 100 id за запрос. */
    async availability(ids: string[]): Promise<{ productId: string; available: number }[]> {
      const unique = [...new Set(ids)]
      const out: { productId: string; available: number }[] = []
      for (let i = 0; i < unique.length; i += MAX_AVAILABILITY_IDS) {
        const chunk = unique.slice(i, i + MAX_AVAILABILITY_IDS)
        const r = await getJson<{ items: { productId: string; available: number }[] }>(`${API_BASE}/availability?ids=${chunk.map(encodeURIComponent).join(',')}`)
        out.push(...r.items)
      }
      return out
    },
  }
}

export type CatalogApi = ReturnType<typeof createCatalogApi>

export const catalogApi = createCatalogApi()
