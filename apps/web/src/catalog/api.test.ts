import { describe, expect, it, vi } from 'vitest'
import { CatalogApiError, createCatalogApi, describeError, searchQuery, type Fetcher } from './api'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('строка запроса к API каталога', () => {
  it('не передаёт значения по умолчанию и пустые фильтры', () => {
    expect(searchQuery({ q: '  ', brands: [], sort: 'name-asc', page: 1, minPrice: null, maxPrice: null })).toBe('')
  })
  it('передаёт все заданные параметры в формате сервера', () => {
    expect(searchQuery({ q: ' фильтр ', category: 'filters', subcategory: 'cabin-filter', brands: ['Brenta', 'Tempro'], minPrice: 100, maxPrice: 900, inStock: true, sort: 'price-desc', page: 2, pageSize: 24 }))
      .toBe('?q=%D1%84%D0%B8%D0%BB%D1%8C%D1%82%D1%80&category=filters&subcategory=cabin-filter&brand=Brenta%2CTempro&minPrice=100&maxPrice=900&inStock=true&sort=price-desc&page=2&pageSize=24')
  })
  it('укорачивает запрос и список брендов до серверных лимитов', () => {
    const s = searchQuery({ q: 'x'.repeat(150), brands: Array.from({ length: 25 }, (_, i) => `b${i}`) })
    expect(new URLSearchParams(s).get('q')).toHaveLength(100)
    expect(new URLSearchParams(s).get('brand')!.split(',')).toHaveLength(20)
  })
})

describe('клиент API каталога', () => {
  it('разбирает ответы и собирает адреса', async () => {
    const calls: string[] = []
    const fetcher: Fetcher = async (url) => {
      calls.push(url)
      if (url.endsWith('/categories')) return json({ items: [{ id: '1', slug: 'oils', title: 'Масла', productCount: 6, children: [] }] })
      if (url.includes('/availability')) return json({ items: [{ productId: 'a', available: 3 }] })
      return json({ items: [], total: 0, page: 1, pageSize: 24 })
    }
    const api = createCatalogApi(fetcher)
    expect(await api.categories()).toEqual([{ id: '1', slug: 'oils', title: 'Масла', productCount: 6, children: [] }])
    expect(await api.products({ q: 'tst', page: 2 })).toMatchObject({ total: 0 })
    expect(await api.availability(['a', 'a'])).toEqual([{ productId: 'a', available: 3 }])
    expect(calls).toEqual(['/api/catalog/categories', '/api/catalog/products?q=tst&page=2', '/api/catalog/availability?ids=a'])
  })

  it('режет список id на запросы по 100', async () => {
    const fetcher = vi.fn<Fetcher>(async (url) => json({ items: new URL(url, 'http://x').searchParams.get('ids')!.split(',').map((productId) => ({ productId, available: 1 })) }))
    const ids = Array.from({ length: 150 }, (_, i) => `id${i}`)
    expect(await createCatalogApi(fetcher).availability(ids)).toHaveLength(150)
    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('ошибки сервера: код и сообщение из тела, 404 и 400 - «не найдено»', async () => {
    const api = createCatalogApi(async () => json({ error: { code: 'NOT_FOUND', message: 'Товар не найден' } }, 404))
    const err = await api.product('x').catch((e: unknown) => e)
    expect(err).toBeInstanceOf(CatalogApiError)
    expect(err as CatalogApiError).toMatchObject({ status: 404, code: 'NOT_FOUND', message: 'Товар не найден', notFound: true })
    const bad = await createCatalogApi(async () => json({ error: { code: 'VALIDATION_ERROR', message: 'id должен быть UUID' } }, 400)).product('t1001').catch((e: unknown) => e)
    expect((bad as CatalogApiError).notFound).toBe(true)
    expect(describeError(bad)).toBe('id должен быть UUID')
  })

  it('сетевая ошибка не раскрывает адреса и не считается «не найдено»', async () => {
    const api = createCatalogApi(async () => { throw new TypeError('Failed to fetch http://127.0.0.1:3001') })
    const err = (await api.categories().catch((e: unknown) => e)) as CatalogApiError
    expect(err).toBeInstanceOf(CatalogApiError)
    expect(err.status).toBeNull()
    expect(err.notFound).toBe(false)
    expect(describeError(err)).not.toContain('127.0.0.1')
  })

  it('не JSON в ответе с ошибкой - общее сообщение', async () => {
    const api = createCatalogApi(async () => new Response('<html>502</html>', { status: 502 }))
    const err = (await api.categories().catch((e: unknown) => e)) as CatalogApiError
    expect(err).toMatchObject({ status: 502, message: 'Сервер каталога ответил ошибкой 502' })
  })
})
