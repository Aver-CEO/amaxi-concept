import { describe, expect, it } from 'vitest'
import {
  applyOperation, isValidLevel, levelOf, MAX_HISTORY, parseQuantity, totalAvailableOf, validateProductEdit,
  type InventoryState, type Operation, type OpContext,
} from './index'

const P = 'p1'
const ctx = (id = 'op-1'): OpContext => ({ now: '2026-11-10T10:00:00.000Z', id, actor: 'тест', knownProductIds: new Set([P, 'p2']) })

function state(store: [number, number], warehouse: [number, number]): InventoryState {
  return {
    schemaVersion: 1,
    stock: [
      { productId: P, locationId: 'store', onHand: store[0], reserved: store[1] },
      { productId: P, locationId: 'warehouse', onHand: warehouse[0], reserved: warehouse[1] },
    ],
    movements: [],
    productEdits: {},
  }
}

const ok = (s: InventoryState, op: Operation, id?: string) => {
  const r = applyOperation(s, op, ctx(id))
  if (!r.ok) throw new Error(`ожидался успех, получено: ${r.error}`)
  return r
}
const fail = (s: InventoryState, op: Operation) => {
  const r = applyOperation(s, op, ctx())
  if (r.ok) throw new Error('ожидалась ошибка')
  return r.error
}

describe('parseQuantity', () => {
  it.each(['1', '10', ' 7 ', 42])('принимает целое положительное: %s', (v) => {
    expect(parseQuantity(v).ok).toBe(true)
  })
  it.each(['', ' ', '0', '-3', '2.5', '1e2', 'abc', '+5', '1 000', '0x10', 2.5, -1])('отклоняет: %j', (v) => {
    expect(parseQuantity(v).ok).toBe(false)
  })
  it('ограничивает сверху', () => {
    expect(parseQuantity('1000001').ok).toBe(false)
    expect(parseQuantity('1000000').ok).toBe(true)
  })
})

describe('поступление', () => {
  it('увеличивает физический остаток и пишет историю', () => {
    const r = ok(state([12, 0], [40, 0]), { type: 'receipt', productId: P, locationId: 'warehouse', quantity: 10 })
    expect(levelOf(r.state.stock, P, 'warehouse')).toMatchObject({ onHand: 50, reserved: 0 })
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(12)
    expect(r.state.movements[0]).toMatchObject({ id: 'op-1', type: 'receipt', toLocationId: 'warehouse', quantity: 10, createdAt: '2026-11-10T10:00:00.000Z' })
  })
  it('создаёт строку остатка, если её не было', () => {
    const s: InventoryState = { ...state([0, 0], [0, 0]), stock: [] }
    const r = ok(s, { type: 'receipt', productId: P, locationId: 'store', quantity: 3 })
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(3)
  })
})

describe('списание', () => {
  it('уменьшает остаток при наличии доступного количества', () => {
    const r = ok(state([16, 0], [0, 0]), { type: 'writeoff', productId: P, locationId: 'store', quantity: 3, reason: 'Брак' })
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(13)
    expect(r.state.movements[0]).toMatchObject({ type: 'writeoff', fromLocationId: 'store', reason: 'Брак' })
  })
  it('не списывает больше доступного', () => {
    expect(fail(state([16, 0], [100, 0]), { type: 'writeoff', productId: P, locationId: 'store', quantity: 17, reason: 'Брак' })).toMatch(/доступно 16/)
  })
  it('не трогает зарезервированное', () => {
    expect(fail(state([10, 8], [0, 0]), { type: 'writeoff', productId: P, locationId: 'store', quantity: 3, reason: 'Брак' })).toMatch(/доступно 2/)
  })
  it('требует причину', () => {
    expect(fail(state([10, 0], [0, 0]), { type: 'writeoff', productId: P, locationId: 'store', quantity: 1, reason: '  ' })).toMatch(/причину/)
  })
})

describe('перемещение', () => {
  it('одновременно меняет два места хранения', () => {
    const s1 = ok(state([12, 0], [40, 0]), { type: 'receipt', productId: P, locationId: 'warehouse', quantity: 10 }).state
    const r = ok(s1, { type: 'transfer', productId: P, from: 'warehouse', to: 'store', quantity: 4 }, 'op-2')
    expect(levelOf(r.state.stock, P, 'warehouse').onHand).toBe(46)
    expect(levelOf(r.state.stock, P, 'store').onHand).toBe(16)
    expect(totalAvailableOf(r.state.stock, P)).toBe(62)
    expect(r.state.movements.map((m) => m.id)).toEqual(['op-2', 'op-1'])
  })
  it('запрещает перемещение в ту же точку', () => {
    expect(fail(state([5, 0], [5, 0]), { type: 'transfer', productId: P, from: 'store', to: 'store', quantity: 1 })).toMatch(/различаться/)
  })
  it('не перемещает больше доступного', () => {
    expect(fail(state([5, 2], [0, 0]), { type: 'transfer', productId: P, from: 'store', to: 'warehouse', quantity: 4 })).toMatch(/доступно 3/)
  })
})

describe('резерв', () => {
  it('резервирует в пределах доступного', () => {
    const r = ok(state([13, 0], [0, 0]), { type: 'reservation', productId: P, locationId: 'store', quantity: 2 })
    expect(levelOf(r.state.stock, P, 'store')).toMatchObject({ onHand: 13, reserved: 2 })
    expect(totalAvailableOf(r.state.stock, P)).toBe(11)
  })
  it('не резервирует больше доступного', () => {
    expect(fail(state([13, 0], [0, 0]), { type: 'reservation', productId: P, locationId: 'store', quantity: 14 })).toMatch(/доступно 13/)
  })
  it('снимает резерв не больше зарезервированного', () => {
    expect(fail(state([13, 2], [0, 0]), { type: 'reservation_release', productId: P, locationId: 'store', quantity: 3 })).toMatch(/в резерве 2/)
    const r = ok(state([13, 2], [0, 0]), { type: 'reservation_release', productId: P, locationId: 'store', quantity: 2 })
    expect(levelOf(r.state.stock, P, 'store').reserved).toBe(0)
  })
})

describe('общие правила', () => {
  it('отклоняет неизвестный товар', () => {
    expect(fail(state([1, 0], [1, 0]), { type: 'receipt', productId: 'zzz', locationId: 'store', quantity: 1 })).toMatch(/не найден/)
  })
  it.each([0, -1, 2.5, Number.NaN])('отклоняет количество %s во всех операциях', (q) => {
    const s = state([10, 0], [10, 0])
    expect(applyOperation(s, { type: 'receipt', productId: P, locationId: 'store', quantity: q }, ctx()).ok).toBe(false)
    expect(applyOperation(s, { type: 'transfer', productId: P, from: 'store', to: 'warehouse', quantity: q }, ctx()).ok).toBe(false)
  })
  it('не изменяет исходное состояние (чистая функция)', () => {
    const s = state([10, 0], [10, 0])
    const snapshot = JSON.parse(JSON.stringify(s)) as InventoryState
    ok(s, { type: 'transfer', productId: P, from: 'store', to: 'warehouse', quantity: 5 })
    expect(s).toEqual(snapshot)
  })
  it('ошибка не создаёт запись в истории', () => {
    const r = applyOperation(state([1, 0], [0, 0]), { type: 'writeoff', productId: P, locationId: 'store', quantity: 5, reason: 'Брак' }, ctx())
    expect(r.ok).toBe(false)
  })
  it('сохраняет инвариант после серии операций', () => {
    let s = state([5, 0], [5, 0])
    const ops: Operation[] = [
      { type: 'receipt', productId: P, locationId: 'store', quantity: 7 },
      { type: 'reservation', productId: P, locationId: 'store', quantity: 4 },
      { type: 'transfer', productId: P, from: 'store', to: 'warehouse', quantity: 8 },
      { type: 'writeoff', productId: P, locationId: 'warehouse', quantity: 13, reason: 'Брак' },
      { type: 'reservation_release', productId: P, locationId: 'store', quantity: 4 },
    ]
    ops.forEach((op, i) => { s = ok(s, op, `op-${i}`).state })
    expect(s.stock.every(isValidLevel)).toBe(true)
    expect(levelOf(s.stock, P, 'store')).toMatchObject({ onHand: 4, reserved: 0 })
    expect(levelOf(s.stock, P, 'warehouse')).toMatchObject({ onHand: 0, reserved: 0 })
  })
  it(`хранит не более ${MAX_HISTORY} записей (ограничение демо-версии)`, () => {
    let s = state([0, 0], [0, 0])
    s = { ...s, movements: Array.from({ length: MAX_HISTORY }, (_, i) => ({ id: `old-${i}`, productId: P, type: 'receipt' as const, quantity: 1, createdAt: '2026-01-01T00:00:00Z', actor: 'тест' })) }
    const r = ok(s, { type: 'receipt', productId: P, locationId: 'store', quantity: 1 }, 'newest')
    expect(r.state.movements).toHaveLength(MAX_HISTORY)
    expect(r.state.movements[0].id).toBe('newest')
  })
})

describe('validateProductEdit', () => {
  const articles = [{ id: 'p1', article: 'TST-A' }, { id: 'p2', article: 'TST-B' }]
  it('нормализует и принимает корректные данные', () => {
    expect(validateProductEdit({ name: '  Фильтр  ', article: 'tst-c', price: 100 }, 'p1', articles)).toEqual({ ok: true, edit: { name: 'Фильтр', article: 'TST-C', price: 100 } })
  })
  it('запрещает чужой артикул', () => {
    expect(validateProductEdit({ article: 'TST-B' }, 'p1', articles).ok).toBe(false)
    expect(validateProductEdit({ article: 'TST-A' }, 'p1', articles).ok).toBe(true)
  })
  it.each([-1, 2.5, 10_000_001])('отклоняет цену %s', (price) => {
    expect(validateProductEdit({ price }, 'p1', articles).ok).toBe(false)
  })
  it('отклоняет короткое название', () => {
    expect(validateProductEdit({ name: 'A' }, 'p1', articles).ok).toBe(false)
  })
})
