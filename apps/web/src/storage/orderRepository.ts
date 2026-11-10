/**
 * Демонстрационные заявки покупателя в localStorage этого браузера.
 *
 * Персональные данные НЕ сохраняются: имя, телефон, адрес и комментарий проверяются
 * в форме, но в заявку попадают только состав, сумма, способ получения и дата.
 * Это не защищённое хранилище и не замена серверным заказам.
 */
import type { Fulfillment } from '../lib/checkout'

export const ORDERS_KEY = 'amaxi-demo-orders'
export const ORDERS_SCHEMA_VERSION = 1
export const MAX_ORDERS = 50

export type DemoOrderLine = { productId: string; name: string; brand: string; article: string; price: number; qty: number }

export type DemoOrder = {
  number: string
  /** Ключ попытки оформления: повторная отправка с тем же ключом не создаёт вторую заявку. */
  requestKey: string
  createdAt: string
  /** Единственный статус демо-заявки. Оплаты, отгрузки и доставки нет. */
  status: 'demo'
  fulfillment: Fulfillment
  lines: DemoOrderLine[]
  itemsCount: number
  total: number
}

export type OrdersState = { schemaVersion: typeof ORDERS_SCHEMA_VERSION; seq: number; orders: DemoOrder[] }

export const emptyOrders = (): OrdersState => ({ schemaVersion: ORDERS_SCHEMA_VERSION, seq: 0, orders: [] })

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v : null)
const posInt = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max ? (v as number) : null)

export const orderNumber = (seq: number) => `ДЕМО-${String(seq).padStart(4, '0')}`

function sanitizeLine(v: unknown): DemoOrderLine | null {
  if (!isObj(v)) return null
  const productId = str(v.productId, 64), name = str(v.name, 200), brand = str(v.brand, 100), article = str(v.article, 64)
  const qty = posInt(v.qty, 9999)
  const price = Number.isInteger(v.price) && (v.price as number) >= 0 && (v.price as number) <= 10_000_000 ? (v.price as number) : null
  if (!productId || !name || !brand || !article || qty === null || price === null) return null
  return { productId, name, brand, article, price, qty }
}

/** Собирает заявку только из известных полей; итоги пересчитываются, лишние поля отбрасываются. */
function sanitizeOrder(v: unknown): DemoOrder | null {
  if (!isObj(v)) return null
  const number = str(v.number, 32), requestKey = str(v.requestKey, 128), createdAt = str(v.createdAt, 40)
  if (!number || !requestKey || !createdAt || Number.isNaN(Date.parse(createdAt))) return null
  if (v.status !== 'demo' || (v.fulfillment !== 'pickup' && v.fulfillment !== 'delivery')) return null
  if (!Array.isArray(v.lines)) return null
  const lines = v.lines.map(sanitizeLine)
  if (!lines.length || lines.some((l) => l === null)) return null
  const ok = lines as DemoOrderLine[]
  return {
    number, requestKey, createdAt, status: 'demo', fulfillment: v.fulfillment, lines: ok,
    itemsCount: ok.reduce((n, l) => n + l.qty, 0),
    total: ok.reduce((s, l) => s + l.price * l.qty, 0),
  }
}

export function sanitizeOrders(raw: unknown): OrdersState {
  if (!isObj(raw) || raw.schemaVersion !== ORDERS_SCHEMA_VERSION || !Array.isArray(raw.orders)) return emptyOrders()
  const seen = new Set<string>()
  const orders: DemoOrder[] = []
  for (const o of raw.orders) {
    const clean = sanitizeOrder(o)
    if (!clean || seen.has(clean.number) || seen.has('k:' + clean.requestKey)) continue
    seen.add(clean.number); seen.add('k:' + clean.requestKey)
    orders.push(clean)
    if (orders.length >= MAX_ORDERS) break
  }
  const maxSeq = orders.reduce((m, o) => Math.max(m, Number(o.number.replace(/\D/g, '')) || 0), 0)
  const seq = Number.isInteger(raw.seq) && (raw.seq as number) >= maxSeq ? (raw.seq as number) : maxSeq
  return { schemaVersion: ORDERS_SCHEMA_VERSION, seq, orders }
}

export type NewOrderInput = { requestKey: string; fulfillment: Fulfillment; lines: DemoOrderLine[]; now: string }

/**
 * Добавляет заявку. Если заявка с таким ключом уже есть — возвращает её (created: false):
 * так повторное нажатие или повторная отправка не создают дубликат.
 */
export function addOrder(state: OrdersState, input: NewOrderInput): { state: OrdersState; order: DemoOrder; created: boolean } {
  const existing = state.orders.find((o) => o.requestKey === input.requestKey)
  if (existing) return { state, order: existing, created: false }
  const seq = state.seq + 1
  const order = sanitizeOrder({ ...input, number: orderNumber(seq), createdAt: input.now, status: 'demo' })
  if (!order) throw new Error('Некорректная заявка')
  return { state: { ...state, seq, orders: [order, ...state.orders].slice(0, MAX_ORDERS) }, order, created: true }
}

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createOrderRepository(storage: () => KV | null) {
  return {
    load(): OrdersState {
      try {
        const s = storage()?.getItem(ORDERS_KEY)
        return s ? sanitizeOrders(JSON.parse(s)) : emptyOrders()
      } catch { return emptyOrders() }
    },
    /** Бросает исключение, если браузер не дал сохранить (приватный режим, переполнение). */
    save(state: OrdersState) {
      const s = storage()
      if (!s) throw new Error('Хранилище недоступно')
      s.setItem(ORDERS_KEY, JSON.stringify(state))
    },
    clear() { try { storage()?.removeItem(ORDERS_KEY) } catch { /* хранилище недоступно */ } },
  }
}

export const localOrderRepository = createOrderRepository(() => (typeof window === 'undefined' ? null : window.localStorage))
