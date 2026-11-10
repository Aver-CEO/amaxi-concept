import { useSyncExternalStore } from 'react'
import { ORDERS_KEY, addOrder, localOrderRepository, type DemoOrder, type DemoOrderLine, type OrdersState } from '../storage/orderRepository'
import type { Fulfillment } from './checkout'

/** Локальные демо-заявки (общие для вкладок одного браузера). */
const repo = localOrderRepository
let state: OrdersState = repo.load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export const ordersStore = {
  getState: () => state,
  subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },

  /** Сохраняет демо-заявку. Перед записью перечитывает хранилище: другая вкладка могла уже создать заявки. */
  place(input: { requestKey: string; fulfillment: Fulfillment; lines: DemoOrderLine[] }):
    { ok: true; order: DemoOrder; created: boolean } | { ok: false; error: string } {
    const fresh = repo.load()
    try {
      const res = addOrder(fresh, { ...input, now: new Date().toISOString() })
      if (res.created) repo.save(res.state)
      state = res.state
      emit()
      return { ok: true, order: res.order, created: res.created }
    } catch {
      return { ok: false, error: 'Браузер не дал сохранить заявку. Проверьте, что сайт не открыт в приватном режиме, и попробуйте ещё раз.' }
    }
  },

  clearAll() { repo.clear(); state = repo.load(); emit() },
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === ORDERS_KEY || e.key === null) { state = repo.load(); emit() }
  })

export const useOrders = (): OrdersState => useSyncExternalStore(ordersStore.subscribe, ordersStore.getState)

export const FULFILLMENT_LABEL: Record<Fulfillment, string> = { pickup: 'Самовывоз', delivery: 'Доставка' }

export function newRequestKey(): string {
  try { if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID() } catch { /* небезопасный контекст */ }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
