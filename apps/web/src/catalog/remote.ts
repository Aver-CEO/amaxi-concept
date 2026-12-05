/**
 * Кэш товаров, прочитанных с сервера, с подпиской для React (useSyncExternalStore).
 * Даёт синхронные ответы getProduct / availableQty / stockOf в режиме api: компоненты корзины,
 * оформления и метаданных написаны под синхронный каталог и не меняются.
 *  - get(id) возвращает товар из кэша; незнакомый id ставится в загрузку, по приходу данных - уведомление подписчиков;
 *  - prime(items) кладёт в кэш страницу выдачи (с доступным количеством), карточка догружается по требованию;
 *  - ответ 404/400 помечает id отсутствующим - корзина удалит такую строку, страница покажет «не найден».
 */
import { useSyncExternalStore } from 'react'
import type { StockLevel } from '@amaxi/domain'
import type { Product } from '../data/products'
import { CatalogApiError, catalogApi, type ApiProductDetail, type ApiProductListItem, type CatalogApi } from './api'
import { toLevels, toProduct } from './mapping'

export type RemoteStatus = 'ready' | 'loading' | 'missing' | 'error' | 'unknown'

type Entry = { product: Product; available: number; levels: StockLevel[]; detail: boolean }

/** После сетевой ошибки повторный запрос того же id - не раньше, чем через этот интервал. */
const RETRY_MS = 8_000

export function createRemoteCatalog(api: CatalogApi, now: () => number = Date.now) {
  const entries = new Map<string, Entry>()
  const pending = new Map<string, Promise<Product | null>>()
  const missing = new Set<string>()
  const failedAt = new Map<string, number>()
  const listeners = new Set<() => void>()
  let version = 0
  const emit = () => { version += 1; listeners.forEach((l) => l()) }

  function putList(item: ApiProductListItem) {
    const cur = entries.get(item.id)
    // карточка подробнее строки выдачи: не затираем её, только обновляем наличие
    if (cur?.detail) { cur.available = item.available; return }
    entries.set(item.id, { product: toProduct(item), available: item.available, levels: [], detail: false })
  }

  function putDetail(d: ApiProductDetail) {
    entries.set(d.id, { product: toProduct(d), available: d.available, levels: toLevels(d), detail: true })
    missing.delete(d.id)
    failedAt.delete(d.id)
  }

  function load(id: string): Promise<Product | null> {
    const inFlight = pending.get(id)
    if (inFlight) return inFlight
    const p = api.product(id)
      .then((d) => { putDetail(d); return entries.get(id)!.product })
      .catch((e: unknown) => {
        if (e instanceof CatalogApiError && e.notFound) missing.add(id)
        else failedAt.set(id, now())
        return null
      })
      .finally(() => { pending.delete(id); emit() })
    pending.set(id, p)
    return p
  }

  const canRetry = (id: string) => now() - (failedAt.get(id) ?? -Infinity) >= RETRY_MS

  return {
    subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },
    getVersion: () => version,

    /** Товар из кэша без запроса. */
    peek: (id: string): Product | undefined => entries.get(id)?.product,

    /** Товар из кэша; незнакомый id ставится в загрузку (один запрос на id, повтор после ошибки - с паузой). */
    get(id: string): Product | undefined {
      const e = entries.get(id)
      if (e) return e.product
      if (!missing.has(id) && !pending.has(id) && canRetry(id)) void load(id)
      return undefined
    },

    /** Полная карточка (описание, OEM, характеристики, наличие по местам). */
    ensureDetail(id: string): Promise<Product | null> {
      const e = entries.get(id)
      if (e?.detail) return Promise.resolve(e.product)
      if (missing.has(id)) return Promise.resolve(null)
      failedAt.delete(id) // явный запрос - без паузы после прошлой ошибки
      return load(id)
    },

    status(id: string): RemoteStatus {
      if (entries.has(id)) return 'ready'
      if (pending.has(id)) return 'loading'
      if (missing.has(id)) return 'missing'
      if (failedAt.has(id)) return 'error'
      return 'unknown'
    },
    hasDetail: (id: string) => !!entries.get(id)?.detail,
    isMissing: (id: string) => missing.has(id),
    available: (id: string) => entries.get(id)?.available ?? 0,
    levels: (id: string): StockLevel[] => entries.get(id)?.levels ?? [],

    /** Страница выдачи или результаты поиска: товары и их наличие попадают в кэш. */
    prime(items: ApiProductListItem[]) {
      if (!items.length) return
      for (const it of items) putList(it)
      emit()
    },

    /** Свежее доступное количество (перед оформлением заявки). Неизвестные серверу id помечаются отсутствующими. */
    async refreshAvailability(ids: string[]): Promise<void> {
      const known = ids.filter((id) => entries.has(id))
      if (!known.length) return
      const rows = await api.availability(known)
      const byId = new Map(rows.map((r) => [r.productId, r.available]))
      for (const id of known) {
        const e = entries.get(id)!
        const a = byId.get(id)
        if (a === undefined) { entries.delete(id); missing.add(id); continue }
        e.available = a
        // по местам сервер здесь не отвечает: таблица на странице товара обновится при следующей загрузке карточки
        if (e.levels.length && e.levels.reduce((s, l) => s + l.onHand, 0) !== a) e.levels = []
      }
      emit()
    },
  }
}

export type RemoteCatalog = ReturnType<typeof createRemoteCatalog>

export const remoteCatalog: RemoteCatalog = createRemoteCatalog(catalogApi)

/** Перерисовка при поступлении товаров с сервера. В демо-режиме версия не меняется. */
export const useRemoteVersion = () => useSyncExternalStore(remoteCatalog.subscribe, remoteCatalog.getVersion)
