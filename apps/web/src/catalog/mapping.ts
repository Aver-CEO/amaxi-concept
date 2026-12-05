/**
 * Преобразование ответов API в модель товара сайта (Product из @amaxi/demo-data),
 * чтобы карточки, корзина и страница товара работали одинаково в обоих режимах каталога.
 */
import { LOCATIONS, type LocationId, type StockLevel } from '@amaxi/domain'
import { CATALOG_CATEGORIES, type Product } from '../data/products'
import type { ApiProductDetail, ApiProductListItem } from './api'

export const isDetail = (x: ApiProductListItem | ApiProductDetail): x is ApiProductDetail => 'attributes' in x

/** Иллюстрация по категории сайта; для категорий вне демо-справочника - общий значок аксессуаров. */
export const artForCategory = (slug: string) => CATALOG_CATEGORIES.find((c) => c.slug === slug)?.art ?? 'acc'

export function toProduct(item: ApiProductListItem | ApiProductDetail): Product {
  const detail = isDetail(item) ? item : null
  return {
    id: item.id,
    name: item.name,
    article: item.article,
    oem: detail?.oem ?? [],
    brand: item.brand,
    category: item.category.slug,
    sub: item.subcategory?.slug ?? '',
    description: detail?.description ?? '',
    specs: [['Бренд', item.brand], ...(detail?.attributes.map((a) => [a.name, a.value] as [string, string]) ?? [])],
    price: Math.round(item.price.amountMinor / 100), // на сайте цены в целых рублях
    art: artForCategory(item.category.slug),
    compatibility: 'unknown',
    // Признак демо-данных на сайте управляется сборкой (VITE_DEMO_CATALOG), а не источником; модель остаётся общей.
    isDemo: true,
  }
}

/**
 * Наличие по местам в виде уровней остатков для таблицы на странице товара.
 * Публичный API отдаёт только доступное количество: физический остаток и резерв - служебные данные.
 */
export function toLevels(detail: ApiProductDetail): StockLevel[] {
  const known = new Set<string>(LOCATIONS.map((l) => l.id))
  return detail.availability
    .filter((a): a is typeof a & { locationId: LocationId } => known.has(a.locationId)) // места, о которых сайт не знает, не показываются
    .map((a) => ({ productId: detail.id, locationId: a.locationId, onHand: a.available, reserved: 0 }))
}
