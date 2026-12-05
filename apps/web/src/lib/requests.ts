import { useSyncExternalStore } from 'react'
import {
  ORDERS_KEY, addNote, addRequest, changeStatus, localRequestRepository,
  type DemoRequest, type NewPartsInput, type NewServiceInput, type RequestDraft, type RequestExtras, type RequestKind, type RequestStatus, type RequestsState,
} from '../storage/requestRepository'
import type { Fulfillment } from './checkout'

/**
 * Локальные демо-заявки (общие для вкладок одного браузера): корзина, подбор запчастей, автосервис.
 * Каждое изменение сначала перечитывает хранилище - другая вкладка могла уже что-то записать.
 */
const repo = localRequestRepository
let state: RequestsState = repo.load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const SAVE_ERROR = 'Браузер не дал сохранить заявку. Проверьте, что сайт не открыт в приватном режиме, и попробуйте ещё раз.'
const ACTOR = 'демо-сотрудник'

type Submitted = { ok: true; request: DemoRequest; created: boolean } | { ok: false; error: string }
type Changed = { ok: true } | { ok: false; error: string }

function persist(next: RequestsState): boolean {
  try { repo.save(next) } catch { return false }
  state = next
  emit()
  return true
}

function update(fn: (s: RequestsState, ctx: { now: string; actor: string }) => { ok: true; state: RequestsState } | { ok: false; error: string }): Changed {
  const res = fn(repo.load(), { now: new Date().toISOString(), actor: ACTOR })
  if (!res.ok) { state = repo.load(); emit(); return res }
  return persist(res.state) ? { ok: true } : { ok: false, error: 'Браузер не дал сохранить изменение.' }
}

export const requestsStore = {
  getState: () => state,
  subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },

  /** Сохраняет новую заявку любого типа (повтор с тем же ключом не создаёт дубликат). */
  submit(input: RequestDraft): Submitted {
    try {
      const res = addRequest(repo.load(), { ...input, now: new Date().toISOString() })
      if (res.created && !persist(res.state)) return { ok: false, error: SAVE_ERROR }
      if (!res.created) { state = res.state; emit() }
      return { ok: true, request: res.request, created: res.created }
    } catch {
      return { ok: false, error: SAVE_ERROR }
    }
  },

  setStatus: (number: string, to: RequestStatus) => update((s, ctx) => changeStatus(s, number, to, ctx)),
  addNote: (number: string, text: string) => update((s, ctx) => addNote(s, number, text, ctx)),

  /** Синтетические примеры для демонстрации (вымышленные данные, помечены как пример). */
  addSamples(): Changed {
    let s = repo.load()
    const stamp = Date.now()
    const now = (minAgo: number) => new Date(stamp - minAgo * 60_000).toISOString()
    const samples: ((NewPartsInput | NewServiceInput) & RequestExtras)[] = [
      { kind: 'service', service: 'Слесарные работы', car: 'Демо-авто седан, 2015', preferredDate: dayAfter(stamp, 2), preferredTime: '10:30', clientName: 'П.', comment: 'Стук спереди справа на неровностях.' },
      { kind: 'parts', query: 'Колодки тормозные передние, Демо-авто хэтчбек 2012', clientName: 'А.', comment: 'Нужен вариант подешевле и оригинал.' },
      { kind: 'service', service: 'Техническое обслуживание', car: 'Демо-авто универсал, 2019', preferredDate: dayAfter(stamp, 1), clientName: 'М.' },
      { kind: 'parts', query: 'DEMVN000000000001', clientName: 'Е.', comment: 'Подобрать комплект ТО по VIN.' },
    ]
    try {
      samples.forEach((x, i) => { s = addRequest(s, { ...x, requestKey: `sample-${stamp}-${i}`, now: now((samples.length - i) * 37), sample: true }).state })
    } catch { return { ok: false, error: 'Не удалось создать примеры' } }
    return persist(s) ? { ok: true } : { ok: false, error: 'Браузер не дал сохранить примеры.' }
  },

  clearAll() { repo.clear(); state = repo.load(); emit() },
}

function dayAfter(ms: number, days: number) {
  const d = new Date(ms + days * 86_400_000)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === ORDERS_KEY || e.key === null) { state = repo.load(); emit() } // только чтение
  })

export const useRequests = (): RequestsState => useSyncExternalStore(requestsStore.subscribe, requestsStore.getState)

export const FULFILLMENT_LABEL: Record<Fulfillment, string> = { pickup: 'Самовывоз', delivery: 'Доставка' }

export const KIND_LABEL: Record<RequestKind, string> = { order: 'Заказ из корзины', parts: 'Подбор запчастей', service: 'Автосервис' }

export const STATUS_LABEL: Record<RequestStatus, string> = {
  new: 'Новая', in_progress: 'В работе', waiting: 'Ожидает уточнения', done: 'Завершена', cancelled: 'Отменена',
}

export function newRequestKey(): string {
  try { if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID() } catch { /* небезопасный контекст */ }
  return `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
