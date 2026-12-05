/**
 * Кэш асинхронных ответов по строковому ключу с подпиской для React.
 * Компоненты читают состояние через useSyncExternalStore и только запускают загрузку в эффекте -
 * без setState в эффектах и без гонок: устаревший запрос отменяется через AbortSignal, его результат не применяется.
 */
import { useEffect, useSyncExternalStore } from 'react'
import { isAbort } from './api'

export type AsyncState<T> =
  | { status: 'loading'; data?: T; error?: undefined }
  | { status: 'ok'; data: T; error?: undefined }
  | { status: 'error'; data?: T; error: string }

export type Loader<T> = (signal: AbortSignal) => Promise<T>

export function createAsyncCache<T>(describe: (e: unknown) => string) {
  const map = new Map<string, AsyncState<T>>()
  const controllers = new Map<string, AbortController>()
  const listeners = new Set<() => void>()
  let version = 0
  const emit = () => { version += 1; listeners.forEach((l) => l()) }

  function start(key: string, loader: Loader<T>) {
    const prev = map.get(key)?.data
    const ctl = new AbortController()
    controllers.set(key, ctl)
    map.set(key, prev === undefined ? { status: 'loading' } : { status: 'loading', data: prev })
    loader(ctl.signal)
      .then((data) => {
        if (ctl.signal.aborted) return
        map.set(key, { status: 'ok', data })
      })
      .catch((e: unknown) => {
        if (ctl.signal.aborted || isAbort(e)) return
        map.set(key, prev === undefined ? { status: 'error', error: describe(e) } : { status: 'error', data: prev, error: describe(e) })
      })
      .finally(() => {
        if (controllers.get(key) === ctl) controllers.delete(key)
        if (!ctl.signal.aborted) emit()
      })
  }

  return {
    subscribe(cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb) } },
    getVersion: () => version,
    get: (key: string): AsyncState<T> | undefined => map.get(key),

    /** Загрузить ключ, если он ещё не загружен и не загружается. Ошибка не повторяется сама - см. retry. */
    ensure(key: string, loader: Loader<T>) {
      if (map.has(key)) return
      start(key, loader)
      emit()
    },

    /** Повтор после ошибки (или принудительное обновление). */
    retry(key: string, loader: Loader<T>) {
      controllers.get(key)?.abort()
      start(key, loader)
      emit()
    },

    /** Забыть ключ и отменить его загрузку. */
    invalidate(key: string) {
      controllers.get(key)?.abort()
      controllers.delete(key)
      if (map.delete(key)) emit()
    },
  }
}

export type AsyncCache<T> = ReturnType<typeof createAsyncCache<T>>

/**
 * Состояние ключа из кэша с автоматической загрузкой. loader должен быть стабильным для данного ключа
 * (useCallback с зависимостью от ключа). key === null - ничего не загружать.
 */
export function useAsyncCache<T>(cache: AsyncCache<T>, key: string | null, loader: Loader<T>): AsyncState<T> | undefined {
  const state = useSyncExternalStore(cache.subscribe, () => (key === null ? undefined : cache.get(key)))
  useEffect(() => {
    if (key !== null) cache.ensure(key, loader)
  }, [cache, key, loader])
  return state
}

/** Номер версии кэша: перерисовка при любом изменении (для списков ключей). */
export const useCacheVersion = <T,>(cache: AsyncCache<T>) => useSyncExternalStore(cache.subscribe, cache.getVersion)
