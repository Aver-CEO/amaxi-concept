/**
 * Слой хранения. Интерфейс InventoryRepository рассчитан на замену localStorage
 * серверным API: достаточно написать другую реализацию (например, HttpInventoryRepository).
 * localStorage здесь - ТОЛЬКО демонстрационный механизм, не многопользовательская база.
 *
 * Версии схемы: 1 - остатки, история, правки товаров; 2 - плюс товары, добавленные импортом.
 * Данные версии 1 переносятся в версию 2 без потерь.
 */
import { MAX_HISTORY, isValidLevel, type AddedProduct, type InventoryState, type ProductEdit } from '@amaxi/domain'
import { CATALOG_CATEGORIES } from '@amaxi/demo-data'
import { createSeedState } from '../domain/seed'
import type { StockLevel, StockMovement } from '@amaxi/domain'

export const SCHEMA_VERSION = 2
export const STORAGE_KEY = 'amaxi-demo-inventory'
/** Предел числа добавленных товаров в демо (localStorage ограничен ~5 МБ). */
export const MAX_ADDED_PRODUCTS = 5000

export interface InventoryRepository {
  /** persist=false - только прочитать (например, по событию из другой вкладки), не перезаписывая хранилище. */
  load(persist?: boolean): InventoryState
  /** false - браузер не дал сохранить (переполнение, приватный режим). */
  save(state: InventoryState): boolean
  reset(): InventoryState
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isLoc = (v: unknown) => v === 'store' || v === 'warehouse'
const MOVE_TYPES = ['receipt', 'transfer', 'reservation', 'reservation_release', 'sale', 'writeoff', 'adjustment']
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null)

function sanitizeAdded(raw: unknown, baseIds: Set<string>): AddedProduct[] {
  if (!Array.isArray(raw)) return []
  const out: AddedProduct[] = []
  const seen = new Set<string>()
  for (const p of raw) {
    if (!isObj(p)) continue
    const id = str(p.id, 80), article = str(p.article, 64), name = str(p.name, 200), brand = str(p.brand, 60)
    const category = str(p.category, 40), createdAt = str(p.createdAt, 40), source = str(p.source, 200) ?? 'импорт'
    const cat = CATALOG_CATEGORIES.find((c) => c.slug === category)
    const sub = typeof p.sub === 'string' && cat?.subs.some((s) => s.slug === p.sub) ? p.sub : ''
    const price = Number.isInteger(p.price) && (p.price as number) >= 0 && (p.price as number) <= 10_000_000 ? (p.price as number) : null
    if (!id || !id.startsWith('imp-') || baseIds.has(id) || seen.has(id) || !article || !name || !brand || !cat || price === null || !createdAt) continue
    seen.add(id)
    out.push({ id, article, name, brand, category: cat.slug, sub, price, createdAt, source })
    if (out.length >= MAX_ADDED_PRODUCTS) break
  }
  return out
}

/** Безопасная сборка состояния из произвольных данных: битые части заменяются или отбрасываются. */
export function sanitizeState(raw: unknown): InventoryState {
  const seed = createSeedState()
  if (!isObj(raw) || (raw.schemaVersion !== SCHEMA_VERSION && raw.schemaVersion !== 1)) return seed
  const baseIds = new Set(seed.stock.map((s) => s.productId))
  const addedProducts = raw.schemaVersion === 1 ? [] : sanitizeAdded(raw.addedProducts, baseIds) // миграция 1 → 2
  const ids = new Set([...baseIds, ...addedProducts.map((p) => p.id)])

  // у каждого товара - строки остатков в обоих местах хранения
  const template: StockLevel[] = [
    ...seed.stock,
    ...addedProducts.flatMap((p) => (['store', 'warehouse'] as const).map((locationId) => ({ productId: p.id, locationId, onHand: 0, reserved: 0 }))),
  ]
  const stored = new Map<string, StockLevel>()
  if (Array.isArray(raw.stock))
    for (const s of raw.stock) {
      if (!isObj(s) || typeof s.productId !== 'string' || !isLoc(s.locationId)) continue
      const level = { productId: s.productId, locationId: s.locationId as StockLevel['locationId'], onHand: s.onHand as number, reserved: s.reserved as number }
      if (ids.has(level.productId) && isValidLevel(level)) stored.set(`${level.productId}|${level.locationId}`, level)
    }
  const stock = template.map((s) => stored.get(`${s.productId}|${s.locationId}`) ?? s)

  const movements: StockMovement[] = []
  const nonNegInt = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : undefined)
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
        before: nonNegInt(m.before), after: nonNegInt(m.after),
      })
      if (movements.length >= MAX_HISTORY) break
    }

  const productEdits: Record<string, ProductEdit> = {}
  if (isObj(raw.productEdits))
    for (const [id, e] of Object.entries(raw.productEdits)) {
      if (!baseIds.has(id) || !isObj(e)) continue
      const edit: ProductEdit = {}
      if (typeof e.name === 'string' && e.name.trim()) edit.name = e.name
      if (typeof e.brand === 'string' && e.brand.trim()) edit.brand = e.brand
      if (typeof e.article === 'string' && e.article.trim()) edit.article = e.article
      if (typeof e.description === 'string') edit.description = e.description
      if (Number.isInteger(e.price) && (e.price as number) >= 0) edit.price = e.price as number
      if (Object.keys(edit).length) productEdits[id] = edit
    }

  return { schemaVersion: SCHEMA_VERSION, stock, movements, productEdits, addedProducts }
}

export const localInventoryRepository: InventoryRepository = {
  load(persist = true) {
    try {
      const s = window.localStorage.getItem(STORAGE_KEY)
      if (!s) return createSeedState()
      const clean = sanitizeState(JSON.parse(s))
      // записываем очищенную версию только при старте вкладки: иначе вкладки перезаписывали бы друг друга
      if (persist) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean))
      return clean
    } catch {
      return createSeedState()
    }
  },
  save(state) {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); return true } catch { return false }
  },
  reset() {
    const s = createSeedState()
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(s)) } catch { /* */ }
    return s
  },
}
