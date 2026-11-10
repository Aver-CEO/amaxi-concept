/**
 * Слой хранения. Интерфейс InventoryRepository рассчитан на замену localStorage
 * серверным API: достаточно написать другую реализацию (например, HttpInventoryRepository).
 * localStorage здесь — ТОЛЬКО демонстрационный механизм, не многопользовательская база.
 */
import { MAX_HISTORY, isValidLevel, type InventoryState, type ProductEdit } from '../domain/ledger'
import { createSeedState } from '../domain/seed'
import type { StockLevel, StockMovement } from '../domain/inventory'

export const SCHEMA_VERSION = 1
export const STORAGE_KEY = 'amaxi-demo-inventory'

export interface InventoryRepository {
  load(): InventoryState
  save(state: InventoryState): void
  reset(): InventoryState
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isLoc = (v: unknown) => v === 'store' || v === 'warehouse'
const MOVE_TYPES = ['receipt', 'transfer', 'reservation', 'reservation_release', 'sale', 'writeoff', 'adjustment']

/** Безопасная сборка состояния из произвольных данных: битые части заменяются или отбрасываются. */
export function sanitizeState(raw: unknown): InventoryState {
  const seed = createSeedState()
  if (!isObj(raw) || raw.schemaVersion !== SCHEMA_VERSION) return seed
  const ids = new Set(seed.stock.map((s) => s.productId))

  const stored = new Map<string, StockLevel>()
  if (Array.isArray(raw.stock))
    for (const s of raw.stock) {
      if (!isObj(s) || typeof s.productId !== 'string' || !isLoc(s.locationId)) continue
      const level = { productId: s.productId, locationId: s.locationId as StockLevel['locationId'], onHand: s.onHand as number, reserved: s.reserved as number }
      if (ids.has(level.productId) && isValidLevel(level)) stored.set(`${level.productId}|${level.locationId}`, level)
    }
  const stock = seed.stock.map((s) => stored.get(`${s.productId}|${s.locationId}`) ?? s)

  const movements: StockMovement[] = []
  if (Array.isArray(raw.movements))
    for (const m of raw.movements) {
      if (!isObj(m) || typeof m.id !== 'string' || typeof m.productId !== 'string' || !ids.has(m.productId)) continue
      if (typeof m.type !== 'string' || !MOVE_TYPES.includes(m.type)) continue
      if (!Number.isInteger(m.quantity) || (m.quantity as number) < 1 || typeof m.createdAt !== 'string' || Number.isNaN(Date.parse(m.createdAt))) continue
      if ((m.fromLocationId !== undefined && !isLoc(m.fromLocationId)) || (m.toLocationId !== undefined && !isLoc(m.toLocationId))) continue
      movements.push({
        id: m.id, productId: m.productId, type: m.type as StockMovement['type'], quantity: m.quantity as number, createdAt: m.createdAt,
        actor: typeof m.actor === 'string' ? m.actor : 'демо',
        fromLocationId: m.fromLocationId as StockMovement['fromLocationId'], toLocationId: m.toLocationId as StockMovement['toLocationId'],
        reason: typeof m.reason === 'string' ? m.reason : undefined, comment: typeof m.comment === 'string' ? m.comment : undefined,
      })
      if (movements.length >= MAX_HISTORY) break
    }

  const productEdits: Record<string, ProductEdit> = {}
  if (isObj(raw.productEdits))
    for (const [id, e] of Object.entries(raw.productEdits)) {
      if (!ids.has(id) || !isObj(e)) continue
      const edit: ProductEdit = {}
      if (typeof e.name === 'string' && e.name.trim()) edit.name = e.name
      if (typeof e.brand === 'string' && e.brand.trim()) edit.brand = e.brand
      if (typeof e.article === 'string' && e.article.trim()) edit.article = e.article
      if (typeof e.description === 'string') edit.description = e.description
      if (Number.isInteger(e.price) && (e.price as number) >= 0) edit.price = e.price as number
      if (Object.keys(edit).length) productEdits[id] = edit
    }

  return { schemaVersion: SCHEMA_VERSION, stock, movements, productEdits }
}

export const localInventoryRepository: InventoryRepository = {
  load() {
    try {
      const s = window.localStorage.getItem(STORAGE_KEY)
      if (!s) return createSeedState()
      const clean = sanitizeState(JSON.parse(s))
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean)) // записываем очищенную версию
      return clean
    } catch {
      return createSeedState()
    }
  },
  save(state) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)) } catch { /* хранилище недоступно */ }
  },
  reset() {
    const s = createSeedState()
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s)) } catch { /* */ }
    return s
  },
}
