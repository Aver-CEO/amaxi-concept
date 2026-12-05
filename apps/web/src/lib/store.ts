import { useSyncExternalStore } from 'react'
import { CATALOG_CATEGORIES, PRODUCTS, type Product } from '../data/products'
import {
  applyBatch, applyOperation, validateProductEdit,
  type AddedProduct, type InventoryState, type OpResult, type Operation, type ProductEdit, type StockLevel,
} from '@amaxi/domain'
import { MAX_ADDED_PRODUCTS, STORAGE_KEY, localInventoryRepository, type InventoryRepository } from '../storage/inventoryRepository'
import type { ImportPlan } from '../import/plan'

/**
 * Единое хранилище состояния склада для публичного сайта и админки (в одном браузере).
 * Репозиторий подменяемый: для сервера достаточно другой реализации InventoryRepository.
 */
const repo: InventoryRepository = localInventoryRepository
const BASE_IDS = new Set(PRODUCTS.map((p) => p.id))

let state: InventoryState = repo.load()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

/** Все известные товары: исходный каталог + добавленные импортом. */
const knownIds = (s: InventoryState) => new Set([...BASE_IDS, ...(s.addedProducts ?? []).map((p) => p.id)])

function commit(next: InventoryState): boolean {
  if (!repo.save(next)) return false
  state = next
  emit()
  return true
}

const newId = () => `op-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
const ACTOR = 'демо-сотрудник'

export type ImportResult =
  | { ok: true; created: number; updated: number; adjustments: number }
  | { ok: false; error: string }

export const inventoryStore = {
  getState: () => state,
  subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },

  /** Единственная точка изменения остатков. */
  dispatch(op: Operation): OpResult {
    const res = applyOperation(state, op, { now: new Date().toISOString(), id: newId(), actor: ACTOR, knownProductIds: knownIds(state) })
    if (!res.ok) return res
    return commit(res.state) ? res : { ok: false, error: 'Браузер не дал сохранить изменения' }
  },

  updateProduct(id: string, edit: ProductEdit): { ok: true } | { ok: false; error: string } {
    if (!knownIds(state).has(id)) return { ok: false, error: 'Товар не найден' }
    const articles = getProducts().map((p) => ({ id: p.id, article: p.article }))
    const v = validateProductEdit(edit, id, articles)
    if (!v.ok) return v
    const next: InventoryState = BASE_IDS.has(id)
      ? { ...state, productEdits: { ...state.productEdits, [id]: { ...state.productEdits[id], ...v.edit } } }
      : { ...state, addedProducts: (state.addedProducts ?? []).map((p) => (p.id === id ? { ...p, ...pick(v.edit) } : p)) }
    return commit(next) ? { ok: true } : { ok: false, error: 'Браузер не дал сохранить изменения' }
  },

  revertProduct(id: string) {
    const { [id]: _removed, ...rest } = state.productEdits
    void _removed
    commit({ ...state, productEdits: rest })
  },

  /**
   * Применение импорта «всё или ничего»:
   * 1) новые товары и изменения карточек; 2) остатки - пакетом корректировок через applyBatch (с записью в историю);
   * 3) одно сохранение. Если корректировка не проходит или браузер не сохранил - состояние не меняется.
   */
  applyImport(plan: ImportPlan, source: string): ImportResult {
    const now = new Date().toISOString()
    const added = state.addedProducts ?? []
    if (added.length + plan.creates.length > MAX_ADDED_PRODUCTS) return { ok: false, error: `В демо можно добавить не больше ${MAX_ADDED_PRODUCTS} товаров` }
    const ids = knownIds(state)
    const clash = plan.creates.find((c) => ids.has(c.id))
    if (clash) return { ok: false, error: `Товар ${clash.article} уже есть в каталоге. Проверьте файл заново.` }

    const newProducts: AddedProduct[] = plan.creates.map((c) => ({
      id: c.id, article: c.article, name: c.name, brand: c.brand, category: c.category, sub: c.sub, price: c.price, createdAt: now, source,
    }))
    const newStock: StockLevel[] = plan.creates.flatMap((c) => (['store', 'warehouse'] as const).map((locationId) => ({ productId: c.id, locationId, onHand: 0, reserved: 0 })))
    const productEdits = { ...state.productEdits }
    let addedProducts = [...added, ...newProducts]
    for (const u of plan.updates) {
      if (u.added) addedProducts = addedProducts.map((p) => (p.id === u.id ? { ...p, ...u.patch } : p))
      else {
        const edit: ProductEdit = {}
        if (u.patch.name !== undefined) edit.name = u.patch.name
        if (u.patch.price !== undefined) edit.price = u.patch.price
        productEdits[u.id] = { ...productEdits[u.id], ...edit }
      }
    }
    const withProducts: InventoryState = { ...state, addedProducts, productEdits, stock: [...state.stock, ...newStock] }

    const ops: Operation[] = plan.stockChanges.map((s) => ({
      type: 'adjustment', productId: s.productId, locationId: s.locationId, onHand: s.to,
      reason: 'Импорт каталога', comment: `Файл «${source}», строка ${s.line}`,
    }))
    const batchId = `imp-${Date.now().toString(36)}`
    const res = applyBatch(withProducts, ops, { now, actor: ACTOR, knownProductIds: knownIds(withProducts), makeId: (i) => `${batchId}-${i}` })
    if (!res.ok) return { ok: false, error: `Импорт не применён: ${res.error} (строка ${plan.stockChanges[res.index]?.line ?? '?'})` }
    if (!commit(res.state)) return { ok: false, error: 'Браузер не дал сохранить данные (нет места или приватный режим). Ничего не изменено.' }
    return { ok: true, created: plan.creates.length, updated: plan.updates.length, adjustments: res.movements.length }
  },

  resetDemo() { state = repo.reset(); emit() },
}

const pick = (e: ProductEdit): Partial<AddedProduct> => {
  const out: Partial<AddedProduct> = {}
  if (e.name !== undefined) out.name = e.name
  if (e.brand !== undefined) out.brand = e.brand
  if (e.article !== undefined) out.article = e.article
  if (e.price !== undefined) out.price = e.price
  return out
}

if (typeof window !== 'undefined')
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) { state = repo.load(false); emit() } // другая вкладка изменила данные: только читаем
  })

export const useInventory = (): InventoryState => useSyncExternalStore(inventoryStore.subscribe, inventoryStore.getState)

const artOf = (category: string) => CATALOG_CATEGORIES.find((c) => c.slug === category)?.art ?? 'acc'

/** Товар каталога из добавленного импортом. Совместимость не заявляется, как и у остальных. */
export function addedToProduct(a: AddedProduct): Product {
  return {
    id: a.id, name: a.name, article: a.article, oem: [], brand: a.brand, category: a.category, sub: a.sub,
    description: 'Товар добавлен импортом каталога. Применимость к автомобилю уточняйте у специалиста.',
    specs: [['Бренд', a.brand]], price: a.price, art: artOf(a.category), compatibility: 'unknown', isDemo: true,
  }
}

/** Товары = исходные тестовые данные с локальными правками + добавленные импортом. */
let cacheKey: InventoryState | null = null
let cache: Product[] = PRODUCTS

export function getProducts(): Product[] {
  const s = inventoryStore.getState()
  if (cacheKey === s) return cache
  cacheKey = s
  cache = [
    ...PRODUCTS.map((p) => {
      const e = s.productEdits[p.id]
      if (!e) return p
      const brand = e.brand ?? p.brand
      return {
        ...p, ...e, brand,
        specs: p.specs.map(([k, v]) => (k === 'Бренд' ? [k, brand] : [k, v])) as Product['specs'],
        oem: p.oem,
      }
    }),
    ...(s.addedProducts ?? []).map(addedToProduct),
  ]
  return cache
}

export const isEdited = (id: string) => !!inventoryStore.getState().productEdits[id]
export const isImported = (id: string) => !BASE_IDS.has(id)
