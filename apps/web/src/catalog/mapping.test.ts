import { describe, expect, it } from 'vitest'
import { toLevels, toProduct } from './mapping'
import type { ApiProductDetail, ApiProductListItem } from './api'

const item: ApiProductListItem = {
  id: '7f0c2a1e-1111-5222-8333-444455556666',
  article: 'TST-FLT-CAB-C1',
  name: 'Фильтр салонный угольный',
  brand: 'Tempro',
  category: { slug: 'filters', title: 'Фильтры' },
  subcategory: { slug: 'cabin-filter', title: 'Салонные' },
  price: { amountMinor: 69_000, currency: 'RUB' },
  available: 54,
}

const detail: ApiProductDetail = {
  ...item,
  description: 'Салонный фильтр.',
  oem: ['T1015-02A'],
  attributes: [{ name: 'Тип', value: 'Угольный' }, { name: 'Длина', value: '215 мм' }],
  availability: [{ locationId: 'store', name: 'Магазин', available: 14 }, { locationId: 'warehouse', name: 'Склад', available: 40 }],
  compatibility: 'unknown',
}

describe('отображение ответов API в модель товара сайта', () => {
  it('строка выдачи: цена в рублях, категория и иллюстрация по справочнику сайта', () => {
    const p = toProduct(item)
    expect(p).toMatchObject({ id: item.id, article: 'TST-FLT-CAB-C1', brand: 'Tempro', category: 'filters', sub: 'cabin-filter', price: 690, art: 'filter', compatibility: 'unknown' })
    expect(p.specs).toEqual([['Бренд', 'Tempro']])
    expect(p.oem).toEqual([])
  })

  it('карточка: описание, OEM и характеристики после бренда', () => {
    const p = toProduct(detail)
    expect(p.description).toBe('Салонный фильтр.')
    expect(p.oem).toEqual(['T1015-02A'])
    expect(p.specs).toEqual([['Бренд', 'Tempro'], ['Тип', 'Угольный'], ['Длина', '215 мм']])
  })

  it('неизвестная категория и копейки: общий значок, округление до рубля', () => {
    const p = toProduct({ ...item, category: { slug: 'tools', title: 'Инструмент' }, subcategory: null, price: { amountMinor: 123_449, currency: 'RUB' } })
    expect(p).toMatchObject({ category: 'tools', sub: '', art: 'acc', price: 1234 })
  })

  it('наличие по местам: только доступное количество, резерв не раскрывается', () => {
    expect(toLevels(detail)).toEqual([
      { productId: item.id, locationId: 'store', onHand: 14, reserved: 0 },
      { productId: item.id, locationId: 'warehouse', onHand: 40, reserved: 0 },
    ])
  })
})
