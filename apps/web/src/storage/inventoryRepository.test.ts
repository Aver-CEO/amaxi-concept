import { describe, expect, it } from 'vitest'
import { SCHEMA_VERSION, sanitizeState } from './inventoryRepository'
import { createSeedState } from '../domain/seed'

const seed = createSeedState()
const first = seed.stock[0]

describe('sanitizeState: защита от повреждённых данных localStorage', () => {
  it.each([null, undefined, 42, 'строка', [], {}, { schemaVersion: 999 }])('возвращает начальные данные для %j', (raw) => {
    expect(sanitizeState(raw)).toEqual(seed)
  })

  it('сохраняет корректные остатки и отбрасывает некорректные', () => {
    const s = sanitizeState({
      schemaVersion: SCHEMA_VERSION,
      stock: [
        { ...first, onHand: 99, reserved: 1 },                                   // корректно
        { productId: seed.stock[1].productId, locationId: seed.stock[1].locationId, onHand: -5, reserved: 0 }, // отрицательный
        { productId: seed.stock[2].productId, locationId: seed.stock[2].locationId, onHand: 3, reserved: 9 },  // резерв > остатка
        { productId: 'неизвестный', locationId: 'store', onHand: 1, reserved: 0 },
        null, 'x',
      ],
    })
    expect(s.stock).toHaveLength(seed.stock.length)
    expect(s.stock[0]).toMatchObject({ onHand: 99, reserved: 1 })
    expect(s.stock[1]).toEqual(seed.stock[1])
    expect(s.stock[2]).toEqual(seed.stock[2])
  })

  it('оставляет только корректные записи истории', () => {
    const good = { id: 'ok', productId: first.productId, type: 'receipt', quantity: 3, createdAt: '2026-01-01T00:00:00Z', toLocationId: 'store' }
    const s = sanitizeState({
      schemaVersion: SCHEMA_VERSION,
      movements: [good, { id: 'a' }, { ...good, id: 'frac', quantity: 2.5 }, { ...good, id: 'type', type: 'hack' }, { ...good, id: 'date', createdAt: 'вчера' }, { ...good, id: 'loc', toLocationId: 'moon' }],
    })
    expect(s.movements.map((m) => m.id)).toEqual(['ok'])
  })

  it('отбрасывает некорректные правки товаров', () => {
    const s = sanitizeState({ schemaVersion: SCHEMA_VERSION, productEdits: { [first.productId]: { price: -5, name: 42 }, nope: { price: 1 } } })
    expect(s.productEdits).toEqual({})
  })
})
