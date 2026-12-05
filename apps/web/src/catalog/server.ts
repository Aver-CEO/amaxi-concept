/**
 * Хуки страниц каталога в режиме api: серверный поиск с пагинацией, фасеты фильтров, дерево категорий.
 * В режиме demo хуки ничего не загружают (ключ null) - вызывать их можно безусловно.
 */
import { useCallback, useEffect, useMemo } from 'react'
import type { Product } from '../data/products'
import { PAGE_SIZE, catalogApi, describeError, searchQuery, type ApiCategoryNode, type ApiFacets, type SearchParams } from './api'
import { createAsyncCache, useAsyncCache, useCacheVersion, type AsyncState } from './asyncCache'
import { toProduct } from './mapping'
import { isApiCatalog } from './mode'
import { remoteCatalog } from './remote'

/** Параметры страницы каталога (lib/catalog.ts, CatalogQuery) в параметры API. */
export type CatalogFilter = {
  q: string
  cat: string
  sub: string
  brands: string[]
  min: number | null
  max: number | null
  inStock: boolean
  sort: string
}

export const toSearchParams = (f: CatalogFilter, page = 1): SearchParams => ({
  q: f.q, category: f.cat || undefined, subcategory: f.sub || undefined, brands: f.brands,
  minPrice: f.min, maxPrice: f.max, inStock: f.inStock, sort: f.sort, page, pageSize: PAGE_SIZE,
})

type PageResult = { items: Product[]; total: number }

const pagesCache = createAsyncCache<PageResult>(describeError)
const facetsCache = createAsyncCache<ApiFacets>(describeError)
const treeCache = createAsyncCache<ApiCategoryNode[]>(describeError)

const loadPage = (params: SearchParams) => async (signal: AbortSignal): Promise<PageResult> => {
  const page = await catalogApi.products(params, signal)
  remoteCatalog.prime(page.items)
  return { items: page.items.map(toProduct), total: page.total }
}

export type ServerSearch = {
  items: Product[]
  total: number
  /** Идёт загрузка (первой страницы или следующей). */
  loading: boolean
  error: string | null
  hasMore: boolean
  retry: () => void
}

/**
 * Серверная выдача: страницы 1…pages по текущим фильтрам, объединённые в один список.
 * Пустой фильтр с min > max на сервер не отправляется (ответ был бы 400) - выдача пустая, как в демо-режиме.
 */
export function useServerSearch(f: CatalogFilter | null, pages: number): ServerSearch {
  const invalid = !!f && f.min !== null && f.max !== null && f.min > f.max
  const keys = useMemo(() => {
    if (!f || invalid) return [] as { key: string; params: SearchParams }[]
    return Array.from({ length: pages }, (_, i) => {
      const params = toSearchParams(f, i + 1)
      return { key: searchQuery(params), params }
    })
  }, [f, pages, invalid])
  const v = useCacheVersion(pagesCache)

  useEffect(() => {
    for (const k of keys) pagesCache.ensure(k.key, loadPage(k.params))
  }, [keys, v])

  // читается на каждой отрисовке: компонент подписан на кэш (v) и перерисовывается при каждом ответе
  const states = keys.map((k) => pagesCache.get(k.key))
  const items = states.flatMap((s) => s?.data?.items ?? [])
  const first = states[0]
  const total = first?.data?.total ?? 0
  const failed = states.find((s) => s?.status === 'error')
  return {
    items,
    total,
    loading: states.some((s) => !s || s.status === 'loading'),
    error: failed?.error ?? null,
    hasMore: !!first?.data && items.length < total,
    retry: () => { for (const k of keys) if (pagesCache.get(k.key)?.status === 'error') pagesCache.retry(k.key, loadPage(k.params)) },
  }
}

/** Бренды и диапазон цен в пределах категории/подкатегории (панель фильтров). */
export function useServerFacets(f: Pick<CatalogFilter, 'cat' | 'sub'> | null): AsyncState<ApiFacets> | undefined {
  const params = useMemo(() => (f ? { category: f.cat || undefined, subcategory: f.sub || undefined } : null), [f])
  const key = params ? searchQuery(params) || '?' : null
  const loader = useCallback((signal: AbortSignal) => catalogApi.facets(params ?? {}, signal), [params])
  return useAsyncCache(facetsCache, key, loader)
}

const loadTree = (signal: AbortSignal) => catalogApi.categories(signal)

/** Дерево категорий с количеством активных товаров (загружается один раз на сессию). */
export function useCategoryTree(enabled = isApiCatalog): AsyncState<ApiCategoryNode[]> | undefined {
  return useAsyncCache(treeCache, enabled ? 'tree' : null, loadTree)
}

/** Количество товаров по slug категории (корневые - с подкатегориями); null - ещё не загружено. */
export function countsFromTree(tree: ApiCategoryNode[] | undefined): Record<string, number> | null {
  if (!tree) return null
  const out: Record<string, number> = {}
  const walk = (nodes: ApiCategoryNode[]) => { for (const n of nodes) { out[n.slug] = n.productCount; walk(n.children) } }
  walk(tree)
  return out
}

/** Повторная загрузка дерева после ошибки. */
export const retryCategoryTree = () => treeCache.retry('tree', loadTree)
