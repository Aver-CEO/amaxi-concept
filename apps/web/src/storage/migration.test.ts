import { describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, sanitizeState } from './inventoryRepository'
import { STOCK } from '../data/products'

const first = STOCK[0]

describe('хранилище склада: версия 2', () => {
  it('данные версии 1 переносятся без потерь', () => {
    const v1 = {
      schemaVersion: 1,
      stock: [{ ...first, onHand: first.onHand + 7 }],
      movements: [{ id: 'm1', productId: first.productId, type: 'receipt', quantity: 7, createdAt: '2026-11-10T10:00:00.000Z', toLocationId: first.locationId, actor: 'тест' }],
      productEdits: { [first.productId]: { price: 777 } },
    }
    const s = sanitizeState(v1)
    expect(s.schemaVersion).toBe(SCHEMA_VERSION)
    expect(s.addedProducts).toEqual([])
    expect(s.stock.find((x) => x.productId === first.productId && x.locationId === first.locationId)?.onHand).toBe(first.onHand + 7)
    expect(s.movements).toHaveLength(1)
    expect(s.productEdits[first.productId]).toEqual({ price: 777 })
  })

  it('добавленные товары проверяются; у каждого - строки остатков; история корректировок сохраняет «было/стало»', () => {
    const good = { id: 'imp-1-a', article: 'IMP-1', name: 'Товар', brand: 'Демо', category: 'filters', sub: 'oil-filter', price: 100, createdAt: '2026-11-10T10:00:00.000Z', source: 'a.csv' }
    const s = sanitizeState({
      schemaVersion: 2,
      stock: [{ productId: 'imp-1-a', locationId: 'store', onHand: 4, reserved: 0 }],
      movements: [{ id: 'm', productId: 'imp-1-a', type: 'adjustment', quantity: 4, createdAt: good.createdAt, toLocationId: 'store', actor: 'x', before: 0, after: 4, reason: 'Импорт каталога' }],
      productEdits: {},
      addedProducts: [
        good,
        { ...good, id: 'imp-1-a' }, // дубликат id
        { ...good, id: 'evil', article: 'X' }, // id не из импорта
        { ...good, id: 'imp-2', category: 'tyres' }, // неизвестная категория
        { ...good, id: 'imp-3', price: -1 },
        { ...good, id: 'imp-4', sub: 'nope' }, // неизвестная подкатегория → пустая
        { ...good, id: first.productId }, // совпадает с исходным каталогом
      ],
    })
    expect(s.addedProducts!.map((p) => p.id)).toEqual(['imp-1-a', 'imp-4'])
    expect(s.addedProducts![1].sub).toBe('')
    expect(s.stock.filter((x) => x.productId === 'imp-1-a')).toEqual([
      { productId: 'imp-1-a', locationId: 'store', onHand: 4, reserved: 0 },
      { productId: 'imp-1-a', locationId: 'warehouse', onHand: 0, reserved: 0 },
    ])
    expect(s.movements[0]).toMatchObject({ type: 'adjustment', before: 0, after: 4 })
  })

  it('неизвестная версия - начальные данные', () => {
    expect(sanitizeState({ schemaVersion: 3, stock: [] }).addedProducts).toEqual([])
  })
})
