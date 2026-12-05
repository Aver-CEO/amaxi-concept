import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { useInventory } from './store'
import { availableQty, getProduct, productState } from './catalog'
import { useRemoteVersion } from '../catalog/remote'

/**
 * Корзина демо-магазина. Хранит только пары «товар - количество» в localStorage.
 * Корзина НЕ резервирует товар и НЕ меняет остатки.
 * В режиме серверного каталога товары догружаются по id: пока товар загружается, строка сохраняется
 * без изменений; удаляется только товар, которого нет в каталоге.
 */
export type CartLine = { productId: string; qty: number }

const KEY = 'amaxi-demo-cart-v1'

const clamp = (productId: string, qty: number) => {
  const max = availableQty(productId)
  const n = Number.isFinite(qty) ? Math.floor(qty) : 0
  return Math.max(0, Math.min(n, max))
}

/** Верхняя граница количества, пока остаток товара ещё не известен (защита от мусора в хранилище). */
const MAX_UNKNOWN_QTY = 999

function sanitize(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return []
  const merged = new Map<string, number>()
  for (const l of raw) {
    if (!l || typeof l !== 'object') continue
    const { productId, qty } = l as Partial<CartLine>
    if (typeof productId !== 'string' || typeof qty !== 'number' || productState(productId) === 'missing') continue
    merged.set(productId, (merged.get(productId) ?? 0) + qty)
  }
  return [...merged]
    .map(([productId, qty]) => ({
      productId,
      qty: productState(productId) === 'ready' ? clamp(productId, qty) : Math.max(0, Math.min(Number.isFinite(qty) ? Math.floor(qty) : 0, MAX_UNKNOWN_QTY)),
    }))
    .filter((l) => l.qty > 0)
}

function load(): CartLine[] {
  try {
    const s = window.localStorage.getItem(KEY)
    return s ? sanitize(JSON.parse(s)) : []
  } catch { return [] }
}

type Action =
  | { type: 'add'; productId: string; qty: number }
  | { type: 'set'; productId: string; qty: number }
  | { type: 'remove'; productId: string }
  | { type: 'clear' }
  | { type: 'replace'; lines: CartLine[] }
  | { type: 'sync' } // остатки изменились: привести корзину к доступному количеству
  | { type: 'dismiss' }

type CartState = { lines: CartLine[]; notice: string | null }

function reducer(state: CartState, a: Action): CartState {
  if (a.type === 'dismiss') return state.notice ? { ...state, notice: null } : state
  if (a.type === 'sync') {
    const fixed = sanitize(state.lines)
    const byId = new Map(fixed.map((l) => [l.productId, l.qty]))
    const changed = state.lines.filter((l) => (byId.get(l.productId) ?? 0) !== l.qty)
    if (!changed.length) return state
    const notice = 'Количество в корзине изменено по текущим остаткам: ' + changed.map((l) => {
      const name = getProduct(l.productId)?.name ?? 'товар, которого больше нет в каталоге'
      const now = byId.get(l.productId) ?? 0
      return name + (now === 0 ? ': нет в наличии, удалён из корзины' : `: было ${l.qty}, стало ${now}`)
    }).join('; ')
    return { lines: fixed, notice }
  }
  const lines = linesReducer(state.lines, a)
  return lines === state.lines ? state : { ...state, lines }
}

function linesReducer(state: CartLine[], a: Exclude<Action, { type: 'sync' } | { type: 'dismiss' }>): CartLine[] {
  switch (a.type) {
    case 'add': {
      if (!getProduct(a.productId)) return state
      const cur = state.find((l) => l.productId === a.productId)?.qty ?? 0
      const qty = clamp(a.productId, cur + a.qty)
      if (qty <= 0) return state
      return cur ? state.map((l) => (l.productId === a.productId ? { ...l, qty } : l)) : [...state, { productId: a.productId, qty }]
    }
    case 'set': {
      const qty = clamp(a.productId, a.qty)
      if (qty <= 0) return state.filter((l) => l.productId !== a.productId)
      return state.map((l) => (l.productId === a.productId ? { ...l, qty } : l))
    }
    case 'remove': return state.filter((l) => l.productId !== a.productId)
    case 'clear': return []
    case 'replace': return a.lines
  }
}

type CartCtx = {
  lines: CartLine[]
  count: number
  total: number
  qtyOf: (id: string) => number
  add: (id: string, qty?: number) => void
  setQty: (id: string, qty: number) => void
  remove: (id: string) => void
  clear: () => void
  notice: string | null
  dismissNotice: () => void
  /** Часть товаров корзины ещё загружается с сервера (сумма и состав пока неполные). */
  pending: boolean
}

const Ctx = createContext<CartCtx | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [{ lines, notice }, dispatch] = useReducer(reducer, undefined, (): CartState => ({ lines: load(), notice: null }))
  const inv = useInventory()
  const remote = useRemoteVersion()

  // Остатки могли измениться (в админке, другой вкладке или на сервере) или товары догрузились:
  // приводим корзину к доступному количеству.
  useEffect(() => { dispatch({ type: 'sync' }) }, [inv, remote])

  useEffect(() => {
    try { window.localStorage.setItem(KEY, JSON.stringify(lines)) } catch { /* хранилище недоступно */ }
  }, [lines])

  useEffect(() => {
    const f = (e: StorageEvent) => { if (e.key === KEY) dispatch({ type: 'replace', lines: load() }) }
    window.addEventListener('storage', f)
    return () => window.removeEventListener('storage', f)
  }, [])

  const add = useCallback((id: string, qty = 1) => dispatch({ type: 'add', productId: id, qty }), [])
  const setQty = useCallback((id: string, qty: number) => dispatch({ type: 'set', productId: id, qty }), [])
  const remove = useCallback((id: string) => dispatch({ type: 'remove', productId: id }), [])
  const clear = useCallback(() => dispatch({ type: 'clear' }), [])

  // считаются на каждой отрисовке: цены и товары могут прийти с сервера или измениться в админке без смены строк корзины
  const total = lines.reduce((s, l) => s + l.qty * (getProduct(l.productId)?.price ?? 0), 0)
  const pending = lines.some((l) => productState(l.productId) === 'pending')

  const value = useMemo<CartCtx>(() => ({
    lines,
    count: lines.reduce((n, l) => n + l.qty, 0),
    total,
    qtyOf: (id) => lines.find((l) => l.productId === id)?.qty ?? 0,
    add, setQty, remove, clear, notice, dismissNotice: () => dispatch({ type: 'dismiss' }),
    pending,
  }), [lines, total, pending, add, setQty, remove, clear, notice])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useCart(): CartCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('useCart вне CartProvider')
  return c
}

/** Экспорт только для модульных тестов. */
export { reducer as cartReducer, sanitize as sanitizeCart }
