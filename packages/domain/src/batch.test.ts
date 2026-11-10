import { describe, expect, it } from 'vitest'
import { applyBatch, applyOperation, levelOf, parseStockLevel, type InventoryState, type Operation } from './index'

const P = 'p1'
const known = new Set([P, 'p2'])
const now = '2026-11-10T10:00:00.000Z'
const ctx = (id = 'op-1') => ({ now, id, actor: 'тест', knownProductIds: known })
const bctx = { now, actor: 'импорт', knownProductIds: known, makeId: (i: number) => `imp-${i}` }

function state(store: [number, number], warehouse: [number, number]): InventoryState {
  return {
    schemaVersion: 2,
    stock: [
      { productId: P, locationId: 'store', onHand: store[0], reserved: store[1] },
      { productId: P, locationId: 'warehouse', onHand: warehouse[0], reserved: warehouse[1] },
    ],
    movements: [],
    productEdits: {},
  }
}
const adj = (onHand: number | string, locationId: 'store' | 'warehouse' = 'store', productId = P): Operation =>
  ({ type: 'adjustment', productId, locationId, onHand: onHand as number, reason: 'Импорт каталога' })

describe('корректировка остатка (adjustment)', () => {
  it('увеличивает остаток и пишет «было → стало» в историю', () => {
    const r = applyOperation(state([5, 0], [0, 0]), adj(12), ctx())
    if (!r.ok) throw new Error(r.error)
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(12)
    expect(r.movement).toMatchObject({ type: 'adjustment', quantity: 7, toLocationId: 'store', before: 5, after: 12, reason: 'Импорт каталога' })
    expect(r.state.movements[0]).toBe(r.movement)
  })
  it('уменьшает остаток: движение «откуда»', () => {
    const r = applyOperation(state([10, 0], [0, 0]), adj(3), ctx())
    if (!r.ok) throw new Error(r.error)
    expect(r.movement).toMatchObject({ quantity: 7, fromLocationId: 'store', before: 10, after: 3 })
  })
  it('создаёт строку остатка, если её не было', () => {
    const r = applyOperation(state([0, 0], [0, 0]), adj(4, 'store', 'p2'), ctx())
    if (!r.ok) throw new Error(r.error)
    expect(levelOf(r.state.stock, 'p2', 'store')).toEqual({ productId: 'p2', locationId: 'store', onHand: 4, reserved: 0 })
  })
  it.each([
    [-1, 'целое число от 0'], ['2.5', 'целое число от 0'], ['abc', 'целое число от 0'], ['', 'целое число от 0'], [2_000_000, 'Не более'],
  ])('отклоняет некорректный остаток %j', (v, msg) => {
    const r = applyOperation(state([5, 0], [0, 0]), adj(v), ctx())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toContain(msg)
  })
  it('не опускает остаток ниже резерва', () => {
    const r = applyOperation(state([10, 6], [0, 0]), adj(5), ctx())
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error).toMatch(/меньше резерва/)
  })
  it('без изменения — ошибка, а не пустая запись в истории', () => {
    const r = applyOperation(state([5, 0], [0, 0]), adj(5), ctx())
    expect(r.ok).toBe(false)
  })
  it('требует причину и известный товар', () => {
    expect(applyOperation(state([5, 0], [0, 0]), { ...adj(6), reason: ' ' } as Operation, ctx()).ok).toBe(false)
    expect(applyOperation(state([5, 0], [0, 0]), adj(6, 'store', 'nope'), ctx()).ok).toBe(false)
  })
  it('parseStockLevel допускает ноль', () => {
    expect(parseStockLevel('0')).toEqual({ ok: true, value: 0 })
    expect(parseStockLevel(' 15 ').ok).toBe(true)
  })
})

describe('пакет операций (applyBatch)', () => {
  it('применяет все операции и возвращает движения по порядку', () => {
    const s = state([5, 0], [1, 0])
    const r = applyBatch(s, [adj(8), adj(0, 'warehouse'), { type: 'transfer', productId: P, from: 'store', to: 'warehouse', quantity: 2 }], bctx)
    if (!r.ok) throw new Error(r.error)
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(6)
    expect(levelOf(r.state.stock, P, 'warehouse').onHand).toBe(2)
    expect(r.movements.map((m) => m.id)).toEqual(['imp-0', 'imp-1', 'imp-2'])
    expect(r.state.movements.map((m) => m.id)).toEqual(['imp-2', 'imp-1', 'imp-0'])
  })
  it('атомарно: при ошибке в середине исходное состояние не меняется', () => {
    const s = state([5, 0], [1, 0])
    const snapshot = JSON.stringify(s)
    const r = applyBatch(s, [adj(8), adj(-3, 'warehouse'), adj(9)], bctx)
    expect(r).toMatchObject({ ok: false, index: 1 })
    expect(JSON.stringify(s)).toBe(snapshot)
  })
  it('учитывает предыдущие операции пакета при проверке следующих', () => {
    const s = state([5, 0], [0, 0])
    const r = applyBatch(s, [adj(1), { type: 'writeoff', productId: P, locationId: 'store', quantity: 2, reason: 'брак' }], bctx)
    expect(r).toMatchObject({ ok: false, index: 1 })
  })
  it('пустой пакет — без изменений', () => {
    const s = state([5, 0], [0, 0])
    const r = applyBatch(s, [], bctx)
    expect(r.ok && r.state).toBe(s)
  })
})
