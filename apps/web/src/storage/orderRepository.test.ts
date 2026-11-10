import { describe, expect, it } from 'vitest'
import { MAX_ORDERS, ORDERS_KEY, addOrder, createOrderRepository, emptyOrders, sanitizeOrders, type DemoOrderLine } from './orderRepository'

const line = (over: Partial<DemoOrderLine> = {}): DemoOrderLine =>
  ({ productId: 't1015', name: 'Фильтр салона угольный', brand: 'ТЕСТ', article: 'TST-1', price: 990, qty: 2, ...over })
const input = (key: string, lines = [line()]) => ({ requestKey: key, fulfillment: 'pickup' as const, lines, now: '2026-11-10T10:00:00.000Z' })

function memoryStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }
}

describe('демо-заявки', () => {
  it('создаёт заявку с номером, статусом «демо» и пересчитанной суммой', () => {
    const { state, order, created } = addOrder(emptyOrders(), input('key-00000001', [line(), line({ productId: 't1002', price: 1500, qty: 3 })]))
    expect(created).toBe(true)
    expect(order.number).toBe('ДЕМО-0001')
    expect(order.status).toBe('demo')
    expect(order.itemsCount).toBe(5)
    expect(order.total).toBe(990 * 2 + 1500 * 3)
    expect(state.orders).toHaveLength(1)
  })

  it('повтор с тем же ключом не создаёт дубликат', () => {
    const a = addOrder(emptyOrders(), input('key-00000001'))
    const b = addOrder(a.state, input('key-00000001'))
    expect(b.created).toBe(false)
    expect(b.state).toBe(a.state)
    expect(b.order.number).toBe('ДЕМО-0001')
    const c = addOrder(b.state, input('key-00000002'))
    expect(c.order.number).toBe('ДЕМО-0002')
    expect(c.state.orders.map((o) => o.number)).toEqual(['ДЕМО-0002', 'ДЕМО-0001'])
  })

  it('не сохраняет посторонние поля, в том числе персональные данные', () => {
    const { state } = addOrder(emptyOrders(), { ...input('key-00000001'), name: 'Иван', phone: '+79001234567', address: 'ул. Ленина' } as never)
    const json = JSON.stringify(state)
    expect(json).not.toMatch(/Иван|79001234567|Ленина|phone|address/)
  })

  it('восстанавливается из повреждённых данных и чужой версии', () => {
    expect(sanitizeOrders('мусор')).toEqual(emptyOrders())
    expect(sanitizeOrders({ schemaVersion: 99, seq: 3, orders: [] })).toEqual(emptyOrders())
    const good = addOrder(emptyOrders(), input('key-00000001')).state
    const raw = {
      ...good, seq: 0,
      orders: [
        ...good.orders,
        { ...good.orders[0] }, // дубликат
        { ...good.orders[0], number: 'ДЕМО-0009', requestKey: 'k2-0000000', status: 'paid' }, // фиктивный статус
        { ...good.orders[0], number: 'ДЕМО-0010', requestKey: 'k3-0000000', lines: [line({ qty: -1 })] },
        { ...good.orders[0], number: 'ДЕМО-0011', requestKey: 'k4-0000000', total: 1, itemsCount: 999 },
      ],
    }
    const s = sanitizeOrders(raw)
    expect(s.orders.map((o) => o.number)).toEqual(['ДЕМО-0001', 'ДЕМО-0011'])
    expect(s.orders[1].total).toBe(1980) // сумма пересчитана, подменённая отброшена
    expect(s.seq).toBe(11) // счётчик не меньше максимального номера
  })

  it('хранит не больше MAX_ORDERS заявок', () => {
    let s = emptyOrders()
    for (let i = 0; i < MAX_ORDERS + 5; i++) s = addOrder(s, input(`key-${String(i).padStart(8, '0')}`)).state
    expect(s.orders).toHaveLength(MAX_ORDERS)
    expect(s.orders[0].number).toBe(`ДЕМО-00${MAX_ORDERS + 5}`)
  })

  it('репозиторий сохраняет и читает версионированные данные', () => {
    const mem = memoryStorage()
    const repo = createOrderRepository(() => mem)
    expect(repo.load()).toEqual(emptyOrders())
    const { state } = addOrder(repo.load(), input('key-00000001'))
    repo.save(state)
    expect(JSON.parse(mem.m.get(ORDERS_KEY)!).schemaVersion).toBe(1)
    expect(repo.load()).toEqual(state)
    mem.m.set(ORDERS_KEY, '{битый json')
    expect(repo.load()).toEqual(emptyOrders())
    repo.clear()
    expect(mem.m.has(ORDERS_KEY)).toBe(false)
  })

  it('сообщает об ошибке, если хранилище недоступно', () => {
    expect(() => createOrderRepository(() => null).save(emptyOrders())).toThrow()
  })
})
