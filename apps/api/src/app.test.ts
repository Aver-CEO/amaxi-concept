import { describe, expect, it, vi } from 'vitest'
import { buildApp } from './app'
import type { CatalogRepository, ProductQuery } from './catalog/types'

const ID = '7f0c2a1e-1111-5222-8333-444455556666'

function fakeRepo(over: Partial<CatalogRepository> = {}): CatalogRepository & { lastQuery?: ProductQuery } {
  const repo: CatalogRepository & { lastQuery?: ProductQuery } = {
    listCategories: async () => [],
    searchProducts: async (q) => { repo.lastQuery = q; return { items: [], total: 0, page: q.page, pageSize: q.pageSize } },
    getProduct: async () => null,
    getAvailability: async (ids) => ids.map((productId) => ({ productId, available: 1 })),
    ...over,
  }
  return repo
}

const make = (repo = fakeRepo(), db = true) => buildApp({ catalog: repo, checkDatabase: async () => db }, { logger: false })

describe('публичный API каталога', () => {
  it('разбирает и нормализует параметры поиска', async () => {
    const repo = fakeRepo()
    const res = await make(repo).inject({ url: '/api/catalog/products?q=%20фильтр%20&brand=Brenta,Tempro,Brenta&minPrice=100&maxPrice=900&inStock=1&sort=price-desc&page=2&pageSize=10' })
    expect(res.statusCode).toBe(200)
    expect(repo.lastQuery).toEqual({ q: 'фильтр', brand: ['Brenta', 'Tempro'], minPrice: 100, maxPrice: 900, inStock: true, sort: 'price-desc', page: 2, pageSize: 10 })
  })

  it.each([
    ['pageSize=1000', 'pageSize'],
    ['page=0', 'page'],
    ['minPrice=500&maxPrice=100', 'minPrice'],
    ['minPrice=-1', 'minPrice'],
    ['minPrice=12.5', 'minPrice'],
    ['category=DROP%20TABLE', 'category'],
    ['sort=random', 'sort'],
    [`q=${'x'.repeat(101)}`, 'q'],
  ])('отклоняет некорректный запрос: %s', async (qs, path) => {
    const res = await make().inject({ url: `/api/catalog/products?${qs}` })
    expect(res.statusCode).toBe(400)
    const body = res.json()
    expect(body.error.code).toBe('VALIDATION_ERROR')
    expect(body.error.details.map((d: { path: string }) => d.path)).toContain(path)
  })

  it('карточка: 400 на некорректный id, 404 на неизвестный', async () => {
    const app = make()
    expect((await app.inject({ url: '/api/catalog/products/abc' })).statusCode).toBe(400)
    const res = await app.inject({ url: `/api/catalog/products/${ID}` })
    expect(res.statusCode).toBe(404)
    expect(res.json().error.code).toBe('NOT_FOUND')
  })

  it('доступность: ограничивает число id и проверяет формат', async () => {
    const app = make()
    expect((await app.inject({ url: '/api/catalog/availability' })).statusCode).toBe(400)
    expect((await app.inject({ url: '/api/catalog/availability?ids=nope' })).statusCode).toBe(400)
    const many = Array.from({ length: 101 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`).join(',')
    expect((await app.inject({ url: `/api/catalog/availability?ids=${many}` })).statusCode).toBe(400)
    const ok = await app.inject({ url: `/api/catalog/availability?ids=${ID},${ID}` })
    expect(ok.json()).toEqual({ items: [{ productId: ID, available: 1 }] })
  })

  it('не содержит изменяющих и административных маршрутов', async () => {
    const app = make()
    for (const [method, url] of [['POST', '/api/catalog/products'], ['PATCH', `/api/catalog/products/${ID}`], ['DELETE', `/api/catalog/products/${ID}`], ['POST', '/api/admin/stock/operations'], ['GET', '/api/admin/stock']] as const) {
      const res = await app.inject({ method, url })
      expect(res.statusCode, `${method} ${url}`).toBe(404)
    }
  })

  it('не раскрывает внутренние ошибки', async () => {
    const repo = fakeRepo({ listCategories: vi.fn(async () => { throw new Error('connection to secret-host:5432 failed') }) })
    const res = await make(repo).inject({ url: '/api/catalog/categories' })
    expect(res.statusCode).toBe(500)
    expect(res.body).not.toContain('secret')
    expect(res.json().error.code).toBe('INTERNAL_ERROR')
  })

  it('добавляет защитные заголовки', async () => {
    const res = await make().inject({ url: '/api/catalog/categories' })
    expect(res.headers['x-content-type-options']).toBe('nosniff')
    expect(res.headers['x-frame-options']).toBe('DENY')
    expect(res.headers['cache-control']).toBe('no-store')
  })

  it('health: 200 при доступной БД, 503 без неё', async () => {
    expect((await make(fakeRepo(), true).inject({ url: '/api/health' })).json()).toEqual({ status: 'ok', database: 'up' })
    const down = await make(fakeRepo(), false).inject({ url: '/api/health' })
    expect(down.statusCode).toBe(503)
  })
})
