import { describe, expect, it, vi } from 'vitest'
import { CatalogApiError, type ApiProductDetail, type ApiProductListItem, type CatalogApi } from './api'
import { createRemoteCatalog } from './remote'

const ID = '7f0c2a1e-1111-5222-8333-444455556666'
const item: ApiProductListItem = {
  id: ID, article: 'TST-A', name: 'Товар', brand: 'Brenta',
  category: { slug: 'filters', title: 'Фильтры' }, subcategory: { slug: 'oil-filter', title: 'Масляные' },
  price: { amountMinor: 52_000, currency: 'RUB' }, available: 5,
}
const detail: ApiProductDetail = {
  ...item, description: 'Описание', oem: ['O-1'], attributes: [{ name: 'Тип', value: 'Накручиваемый' }],
  availability: [{ locationId: 'store', name: 'Магазин', available: 2 }, { locationId: 'warehouse', name: 'Склад', available: 3 }], compatibility: 'unknown',
}

function fakeApi(over: Partial<CatalogApi> = {}): CatalogApi {
  return {
    categories: vi.fn(async () => []),
    products: vi.fn(async () => ({ items: [], total: 0, page: 1, pageSize: 24 })),
    product: vi.fn(async () => detail),
    facets: vi.fn(async () => ({ brands: [], price: null })),
    availability: vi.fn(async (ids: string[]) => ids.map((productId) => ({ productId, available: 1 }))),
    ...over,
  }
}

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('кэш товаров с сервера', () => {
  it('get: незнакомый id ставится в загрузку один раз, подписчики уведомляются', async () => {
    const api = fakeApi()
    const rc = createRemoteCatalog(api)
    const cb = vi.fn()
    rc.subscribe(cb)
    expect(rc.get(ID)).toBeUndefined()
    expect(rc.get(ID)).toBeUndefined()
    expect(rc.status(ID)).toBe('loading')
    await tick()
    expect(api.product).toHaveBeenCalledTimes(1)
    expect(cb).toHaveBeenCalled()
    expect(rc.get(ID)).toMatchObject({ article: 'TST-A', oem: ['O-1'], price: 520 })
    expect(rc.available(ID)).toBe(5)
    expect(rc.levels(ID).map((l) => l.onHand)).toEqual([2, 3])
    expect(rc.hasDetail(ID)).toBe(true)
  })

  it('404 и 400 помечают id отсутствующим без повторных запросов', async () => {
    const api = fakeApi({ product: vi.fn(async () => { throw new CatalogApiError('нет', 404, 'NOT_FOUND') }) })
    const rc = createRemoteCatalog(api)
    rc.get('nope')
    await tick()
    expect(rc.status('nope')).toBe('missing')
    expect(rc.get('nope')).toBeUndefined()
    expect(await rc.ensureDetail('nope')).toBeNull()
    expect(api.product).toHaveBeenCalledTimes(1)
  })

  it('сетевая ошибка: повтор только после паузы или по явному запросу', async () => {
    let t = 1_000
    const api = fakeApi({ product: vi.fn(async () => { throw new CatalogApiError('сеть', null) }) })
    const rc = createRemoteCatalog(api, () => t)
    rc.get(ID)
    await tick()
    expect(rc.status(ID)).toBe('error')
    rc.get(ID)
    expect(api.product).toHaveBeenCalledTimes(1)
    t += 10_000
    rc.get(ID)
    await tick()
    expect(api.product).toHaveBeenCalledTimes(2)
    void rc.ensureDetail(ID)
    expect(api.product).toHaveBeenCalledTimes(3)
  })

  it('prime: строки выдачи доступны синхронно, карточка не затирается строкой', async () => {
    const rc = createRemoteCatalog(fakeApi())
    rc.prime([item])
    expect(rc.get(ID)?.oem).toEqual([])
    expect(rc.hasDetail(ID)).toBe(false)
    await rc.ensureDetail(ID)
    expect(rc.get(ID)?.oem).toEqual(['O-1'])
    rc.prime([{ ...item, available: 1 }])
    expect(rc.get(ID)?.oem).toEqual(['O-1'])
    expect(rc.available(ID)).toBe(1)
  })

  it('refreshAvailability: обновляет наличие, неизвестные серверу товары удаляет', async () => {
    const api = fakeApi({ availability: vi.fn(async () => [{ productId: ID, available: 0 }]) })
    const rc = createRemoteCatalog(api)
    rc.prime([item, { ...item, id: 'gone' }])
    const cb = vi.fn()
    rc.subscribe(cb)
    await rc.refreshAvailability([ID, 'gone', 'never-seen'])
    expect(api.availability).toHaveBeenCalledWith([ID, 'gone'])
    expect(rc.available(ID)).toBe(0)
    expect(rc.isMissing('gone')).toBe(true)
    expect(rc.peek('gone')).toBeUndefined()
    expect(cb).toHaveBeenCalledTimes(1)
  })
})
