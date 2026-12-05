/**
 * Единый демонстрационный слой заявок в localStorage этого браузера:
 * заявки из корзины, обращения за подбором запчастей и записи в автосервис.
 *
 * Это продолжение хранилища демо-заявок этапа 7 (тот же ключ). Версия 1 хранила только
 * заявки из корзины; при чтении они переносятся в версию 2 без потерь.
 *
 * Персональные данные не сохраняются:
 * - телефон, адрес доставки и e-mail не попадают в хранилище вообще;
 * - имя сохраняется обезличенно (первая буква), кроме тестового имени из кнопки «Подставить тестовые»;
 * - в свободном тексте скрываются номера телефонов, e-mail и серийная часть VIN.
 * Это не защищённое хранилище и не замена серверной CRM.
 */
import type { Fulfillment } from '../lib/checkout'
import { TEST_CONTACT } from '../lib/checkout'

export const ORDERS_KEY = 'amaxi-demo-orders'
export const REQUESTS_SCHEMA_VERSION = 2
export const MAX_REQUESTS = 200
export const MAX_HISTORY_PER_REQUEST = 50
export const TEXT_LIMITS = { comment: 500, note: 300, query: 200, car: 80, service: 80, name: 40 } as const

export type RequestKind = 'order' | 'parts' | 'service'
export const REQUEST_STATUSES = ['new', 'in_progress', 'waiting', 'done', 'cancelled'] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]

export type DemoOrderLine = { productId: string; name: string; brand: string; article: string; price: number; qty: number }

export type HistoryEntry =
  | { at: string; actor: string; type: 'created' }
  | { at: string; actor: string; type: 'status'; from: RequestStatus; to: RequestStatus }
  | { at: string; actor: string; type: 'note'; text: string }

type Base = {
  number: string
  /** Ключ попытки отправки: повтор с тем же ключом не создаёт вторую заявку. */
  requestKey: string
  createdAt: string
  /** Демонстрационный статус обработки. Не влияет на остатки и резервы, клиенту ничего не отправляется. */
  status: RequestStatus
  /** Имя в обезличенном виде («И.») либо тестовое имя. */
  clientName?: string
  /** Комментарий клиента без телефонов, e-mail и серийной части VIN. */
  comment?: string
  history: HistoryEntry[]
  /** Пример, добавленный кнопкой в админке (синтетические данные). */
  sample?: boolean
}

export type DemoOrder = Base & { kind: 'order'; fulfillment: Fulfillment; lines: DemoOrderLine[]; itemsCount: number; total: number }
export type PartsRequest = Base & { kind: 'parts'; query?: string }
export type ServiceRequest = Base & { kind: 'service'; service: string; car: string; vin?: string; preferredDate?: string; preferredTime?: string }
export type DemoRequest = DemoOrder | PartsRequest | ServiceRequest

export type RequestsState = { schemaVersion: typeof REQUESTS_SCHEMA_VERSION; seq: number; requests: DemoRequest[] }

export const emptyRequests = (): RequestsState => ({ schemaVersion: REQUESTS_SCHEMA_VERSION, seq: 0, requests: [] })
export const orderNumber = (seq: number) => `ДЕМО-${String(seq).padStart(4, '0')}`

// ---------- обезличивание ----------

const PHONE_RE = /(?:\+7|\b8)[\s\-(]*\d{3}[\s\-)]*\d{3}[\s-]*\d{2}[\s-]*\d{2}\b|\b9\d{9}\b/g
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/g
const VIN_RE = /\b([A-HJ-NPR-Z0-9]{11})[A-HJ-NPR-Z0-9]{6}\b/gi
// eslint-disable-next-line no-control-regex -- намеренно вырезаем управляющие символы
const CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

/** Скрывает телефоны, e-mail и серийную часть VIN, убирает управляющие символы, ограничивает длину. */
export function scrubText(v: unknown, max: number): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.replace(CONTROL_RE, '').replace(EMAIL_RE, '[e-mail скрыт]').replace(PHONE_RE, '[телефон скрыт]')
    .replace(VIN_RE, (_, head: string) => `${head.toUpperCase()}******`).trim()
  return s ? s.slice(0, max) : undefined
}

/** VIN: оставляем 11 знаков (модель и завод), серийный номер скрываем. */
export function maskVin(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.toUpperCase().replace(/\s/g, '')
  if (/^[A-HJ-NPR-Z0-9]{11}\*{6}$/.test(s)) return s
  return /^[A-HJ-NPR-Z0-9]{17}$/.test(s) ? `${s.slice(0, 11)}******` : undefined
}

/** Имя: тестовое сохраняется как есть, любое другое - только первой буквой. */
export function pseudonymizeName(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.trim().replace(/\s+/g, ' ')
  if (!s) return undefined
  if (s === TEST_CONTACT.name) return s
  if (/^[A-Za-zА-Яа-яЁё]\.$/.test(s)) return s.toUpperCase()
  const first = s.match(/[A-Za-zА-Яа-яЁё]/)?.[0]
  return first ? `${first.toUpperCase()}.` : undefined
}

// ---------- проверка данных из хранилища ----------

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v : null)
const posInt = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max ? (v as number) : null)
const isDate = (v: unknown): v is string => typeof v === 'string' && v.length <= 40 && !Number.isNaN(Date.parse(v))
const isStatus = (v: unknown): v is RequestStatus => REQUEST_STATUSES.includes(v as RequestStatus)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

function sanitizeLine(v: unknown): DemoOrderLine | null {
  if (!isObj(v)) return null
  const productId = str(v.productId, 64), name = str(v.name, 200), brand = str(v.brand, 100), article = str(v.article, 64)
  const qty = posInt(v.qty, 9999)
  const price = Number.isInteger(v.price) && (v.price as number) >= 0 && (v.price as number) <= 10_000_000 ? (v.price as number) : null
  if (!productId || !name || !brand || !article || qty === null || price === null) return null
  return { productId, name, brand, article, price, qty }
}

function sanitizeHistory(v: unknown, createdAt: string): HistoryEntry[] {
  const out: HistoryEntry[] = []
  if (Array.isArray(v))
    for (const h of v) {
      if (!isObj(h) || !isDate(h.at)) continue
      const actor = str(h.actor, 60) ?? 'демо-сотрудник'
      if (h.type === 'created') out.push({ at: h.at, actor, type: 'created' })
      else if (h.type === 'status' && isStatus(h.from) && isStatus(h.to) && h.from !== h.to) out.push({ at: h.at, actor, type: 'status', from: h.from, to: h.to })
      else if (h.type === 'note') { const text = scrubText(h.text, TEXT_LIMITS.note); if (text) out.push({ at: h.at, actor, type: 'note', text }) }
    }
  if (!out.some((h) => h.type === 'created')) out.unshift({ at: createdAt, actor: 'сайт', type: 'created' })
  return out.slice(-MAX_HISTORY_PER_REQUEST)
}

/** Собирает заявку только из известных полей. Лишние поля (в том числе телефон и адрес) отбрасываются. */
export function sanitizeRequest(v: unknown, legacy = false): DemoRequest | null {
  if (!isObj(v)) return null
  const number = str(v.number, 32), requestKey = str(v.requestKey, 128), createdAt = v.createdAt
  if (!number || !requestKey || !isDate(createdAt)) return null
  // версия 1 знала только заявки из корзины со статусом «demo»
  const kind = legacy ? 'order' : v.kind
  const status: RequestStatus | null = legacy ? (v.status === 'demo' ? 'new' : null) : isStatus(v.status) ? v.status : null
  if (!status) return null
  const base: Base = {
    number, requestKey, createdAt, status,
    clientName: pseudonymizeName(v.clientName),
    comment: scrubText(v.comment, TEXT_LIMITS.comment),
    history: sanitizeHistory(legacy ? undefined : v.history, createdAt),
    sample: v.sample === true ? true : undefined,
  }
  if (kind === 'order') {
    if ((v.fulfillment !== 'pickup' && v.fulfillment !== 'delivery') || !Array.isArray(v.lines)) return null
    const lines = v.lines.map(sanitizeLine)
    if (!lines.length || lines.some((l) => l === null)) return null
    const ok = lines as DemoOrderLine[]
    return {
      ...base, kind, fulfillment: v.fulfillment, lines: ok,
      itemsCount: ok.reduce((n, l) => n + l.qty, 0),
      total: ok.reduce((s, l) => s + l.price * l.qty, 0),
    }
  }
  if (kind === 'parts') {
    const query = scrubText(v.query, TEXT_LIMITS.query)
    if (!query && !base.comment) return null
    return { ...base, kind, query }
  }
  if (kind === 'service') {
    const service = scrubText(v.service, TEXT_LIMITS.service), car = scrubText(v.car, TEXT_LIMITS.car)
    if (!service || !car) return null
    return {
      ...base, kind, service, car, vin: maskVin(v.vin),
      preferredDate: typeof v.preferredDate === 'string' && DATE_RE.test(v.preferredDate) ? v.preferredDate : undefined,
      preferredTime: typeof v.preferredTime === 'string' && TIME_RE.test(v.preferredTime) ? v.preferredTime : undefined,
    }
  }
  return null
}

/** Читает данные версий 1 и 2. Повреждённые записи отбрасываются, чужие версии - игнорируются. */
export function sanitizeRequests(raw: unknown): RequestsState {
  if (!isObj(raw)) return emptyRequests()
  const legacy = raw.schemaVersion === 1
  const list = legacy ? raw.orders : raw.requests
  if ((!legacy && raw.schemaVersion !== REQUESTS_SCHEMA_VERSION) || !Array.isArray(list)) return emptyRequests()
  const seen = new Set<string>()
  const requests: DemoRequest[] = []
  for (const o of list) {
    const clean = sanitizeRequest(o, legacy)
    if (!clean || seen.has(clean.number) || seen.has('k:' + clean.requestKey)) continue
    seen.add(clean.number); seen.add('k:' + clean.requestKey)
    requests.push(clean)
    if (requests.length >= MAX_REQUESTS) break
  }
  const maxSeq = requests.reduce((m, o) => Math.max(m, Number(o.number.replace(/\D/g, '')) || 0), 0)
  const seq = Number.isInteger(raw.seq) && (raw.seq as number) >= maxSeq ? (raw.seq as number) : maxSeq
  return { schemaVersion: REQUESTS_SCHEMA_VERSION, seq, requests }
}

// ---------- изменения ----------

export type NewOrderInput = { kind: 'order'; fulfillment: Fulfillment; lines: DemoOrderLine[] }
export type NewPartsInput = { kind: 'parts'; query?: string }
export type NewServiceInput = { kind: 'service'; service: string; car: string; vin?: string; preferredDate?: string; preferredTime?: string }
export type RequestExtras = { clientName?: string; comment?: string; sample?: boolean }
/** Данные новой заявки без времени создания (его ставит хранилище). */
export type RequestDraft = (NewOrderInput | NewPartsInput | NewServiceInput) & RequestExtras & { requestKey: string }
export type NewRequestInput = RequestDraft & { now: string }

/**
 * Добавляет заявку. Если заявка с таким ключом уже есть - возвращает её (created: false):
 * так повторное нажатие или повторная отправка не создают дубликат.
 */
export function addRequest(state: RequestsState, input: NewRequestInput): { state: RequestsState; request: DemoRequest; created: boolean } {
  const existing = state.requests.find((o) => o.requestKey === input.requestKey)
  if (existing) return { state, request: existing, created: false }
  const seq = state.seq + 1
  const actor = input.sample ? 'пример' : 'сайт'
  const request = sanitizeRequest({
    ...input, number: orderNumber(seq), createdAt: input.now, status: 'new',
    history: [{ at: input.now, actor, type: 'created' }],
  })
  if (!request) throw new Error('Некорректная заявка')
  return { state: { ...state, seq, requests: [request, ...state.requests].slice(0, MAX_REQUESTS) }, request, created: true }
}

type Change = { ok: true; state: RequestsState; request: DemoRequest } | { ok: false; error: string }

function patch(state: RequestsState, number: string, fn: (r: DemoRequest) => DemoRequest | string): Change {
  const r = state.requests.find((x) => x.number === number)
  if (!r) return { ok: false, error: 'Заявка не найдена. Возможно, её удалили в другой вкладке.' }
  const next = fn(r)
  if (typeof next === 'string') return { ok: false, error: next }
  return { ok: true, request: next, state: { ...state, requests: state.requests.map((x) => (x.number === number ? next : x)) } }
}

const pushHistory = (r: DemoRequest, h: HistoryEntry): HistoryEntry[] => [...r.history, h].slice(-MAX_HISTORY_PER_REQUEST)

/** Меняет демо-статус и записывает изменение в историю. Остатки и резервы не затрагиваются. */
export function changeStatus(state: RequestsState, number: string, to: RequestStatus, ctx: { now: string; actor: string }): Change {
  if (!isStatus(to)) return { ok: false, error: 'Неизвестный статус' }
  return patch(state, number, (r) => (r.status === to ? 'Статус уже установлен'
    : { ...r, status: to, history: pushHistory(r, { at: ctx.now, actor: ctx.actor, type: 'status', from: r.status, to }) }))
}

/** Внутренний комментарий сотрудника. Хранится в истории заявки, клиенту не отправляется. */
export function addNote(state: RequestsState, number: string, text: string, ctx: { now: string; actor: string }): Change {
  const clean = scrubText(text, TEXT_LIMITS.note)
  if (!clean) return { ok: false, error: 'Введите текст комментария' }
  return patch(state, number, (r) => ({ ...r, history: pushHistory(r, { at: ctx.now, actor: ctx.actor, type: 'note', text: clean }) }))
}

// ---------- репозиторий ----------

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createRequestRepository(storage: () => KV | null) {
  return {
    /** Только чтение: не перезаписывает хранилище (важно для событий из других вкладок). */
    load(): RequestsState {
      try {
        const s = storage()?.getItem(ORDERS_KEY)
        return s ? sanitizeRequests(JSON.parse(s)) : emptyRequests()
      } catch { return emptyRequests() }
    },
    /** Бросает исключение, если браузер не дал сохранить (приватный режим, переполнение). */
    save(state: RequestsState) {
      const s = storage()
      if (!s) throw new Error('Хранилище недоступно')
      s.setItem(ORDERS_KEY, JSON.stringify(state))
    },
    clear() { try { storage()?.removeItem(ORDERS_KEY) } catch { /* хранилище недоступно */ } },
  }
}

export const localRequestRepository = createRequestRepository(() => (typeof window === 'undefined' ? null : window.localStorage))
