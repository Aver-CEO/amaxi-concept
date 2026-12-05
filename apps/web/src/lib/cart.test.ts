import { describe, expect, it } from 'vitest'
import { cartReducer, sanitizeCart } from './cart'
import { availableQty } from './catalog'

// t1005 - тестовый антифриз: 5 шт. в магазине, 0 на складе
const ID = 't1005'
const empty = { lines: [], notice: null }

describe('корзина', () => {
  it('ограничивает количество доступным остатком', () => {
    expect(availableQty(ID)).toBe(5)
    const s = cartReducer(empty, { type: 'add', productId: ID, qty: 99 })
    expect(s.lines).toEqual([{ productId: ID, qty: 5 }])
    const s2 = cartReducer(s, { type: 'add', productId: ID, qty: 1 })
    expect(s2.lines[0].qty).toBe(5)
  })

  it('не допускает отрицательного и дробного количества', () => {
    const s = cartReducer(empty, { type: 'add', productId: ID, qty: 3 })
    expect(cartReducer(s, { type: 'add', productId: ID, qty: -10 }).lines[0].qty).toBe(3)
    expect(cartReducer(s, { type: 'set', productId: ID, qty: -2 }).lines).toEqual([])
    expect(cartReducer(s, { type: 'set', productId: ID, qty: 2.9 }).lines[0].qty).toBe(2)
  })

  it('игнорирует неизвестные товары', () => {
    expect(cartReducer(empty, { type: 'add', productId: 'nope', qty: 1 })).toBe(empty)
  })

  it('синхронизация без изменений не создаёт новое состояние', () => {
    const s = cartReducer(empty, { type: 'add', productId: ID, qty: 2 })
    expect(cartReducer(s, { type: 'sync' })).toBe(s)
  })

  it('синхронизация уменьшает лишнее и сообщает об этом', () => {
    const tooMany = { lines: [{ productId: ID, qty: 9 }], notice: null }
    const s = cartReducer(tooMany, { type: 'sync' })
    expect(s.lines).toEqual([{ productId: ID, qty: 5 }])
    expect(s.notice).toMatch(/было 9, стало 5/)
    expect(cartReducer(s, { type: 'dismiss' }).notice).toBeNull()
  })

  it('восстанавливает корзину из повреждённых данных', () => {
    expect(sanitizeCart('мусор')).toEqual([])
    expect(sanitizeCart([{ productId: ID, qty: 2 }, { productId: ID, qty: 2 }, { productId: 'nope', qty: 1 }, { productId: ID }, null])).toEqual([{ productId: ID, qty: 4 }])
  })
})
