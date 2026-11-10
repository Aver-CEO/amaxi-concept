import { useSyncExternalStore } from 'react'
import { PRODUCTS, type Product } from '../data/products'
import { applyOperation, validateProductEdit, type InventoryState, type OpResult, type Operation, type ProductEdit } from '../domain/ledger'
import { STORAGE_KEY, localInventoryRepository, type InventoryRepository } from '../storage/inventoryRepository'

/**
 * Единое хранилище состояния склада для публичного сайта и админки (в одном браузере).
 * Репозиторий подменяемый: для сервера достаточно другой реализации InventoryRepository.
 */
const repo: InventoryRepository = localInventoryRepository
const KNOWN = new Set(PRODUCTS.map((p) => p.id))

let state: InventoryState = repo.load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

function commit(next: InventoryState) {
  state = next
  repo.save(next)
  emit()
}

const newId = () => `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export const inventoryStore = {
  getState: () => state,
  subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },

  /** Единственная точка изменения остатков. */
  dispatch(op: Operation): OpResult {
    const res = applyOperation(state, op, { now: new Date().toISOString(), id: newId(), actor: 'демо-сотрудник', knownProductIds: KNOWN })
    if (res.ok) commit(res.state)
    return res
  },

  updateProduct(id: string, edit: ProductEdit): { ok: true } | { ok: false; error: string } {
    if (!KNOWN.has(id)) return { ok: false, error: 'Товар не найден' }
    const articles = getProducts().map((p) => ({ id: p.id, article: p.article }))
    const v = validateProductEdit(edit, id, articles)
    if (!v.ok) return v
    commit({ ...state, productEdits: { ...state.productEdits, [id]: { ...state.productEdits[id], ...v.edit } } })
    return { ok: true }
  },

  revertProduct(id: string) {
    const { [id]: _removed, ...rest } = state.productEdits
    void _removed
    commit({ ...state, productEdits: rest })
  },

  resetDemo() { state = repo.reset(); emit() },
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { state = repo.load(); emit() }
  })

export const useInventory = (): InventoryState => useSyncExternalStore(inventoryStore.subscribe, inventoryStore.getState)

/** Товары = исходные тестовые данные + локальные правки из админки. */
let cacheKey: InventoryState | null = null
let cache: Product[] = PRODUCTS

export function getProducts(): Product[] {
  const s = inventoryStore.getState()
  if (cacheKey === s) return cache
  cacheKey = s
  cache = PRODUCTS.map((p) => {
    const e = s.productEdits[p.id]
    if (!e) return p
    const brand = e.brand ?? p.brand
    return {
      ...p, ...e, brand,
      specs: p.specs.map(([k, v]) => (k === 'Бренд' ? [k, brand] : [k, v])) as Product['specs'],
      oem: p.oem,
    }
  })
  return cache
}

export const isEdited = (id: string) => !!inventoryStore.getState().productEdits[id]
