/**
 * Применение метаданных к <head> в браузере + разбор маршрута для SEO.
 * Конфигурация домена - переменные окружения (docs/SEO.md):
 *   VITE_SITE_URL           https://… - домен сайта; без него canonical и абсолютные URL не выводятся
 *   VITE_ALLOW_INDEXING     true - открыть индексацию (только вместе с VITE_SITE_URL)
 *   VITE_DEMO_CATALOG       false - каталог настоящий, можно индексировать товары (по умолчанию true)
 *   VITE_CONTACTS_CONFIRMED true - контакты подтверждены владельцем, можно отдавать Schema.org
 */
import { CONTACTS } from '../data/content'
import { buildMeta, isPrivatePath, makeConfig, SITE_NAME, type PageMeta, type RouteInfo } from './seo'
import { getCategory, getProduct, getSub, parseQuery, productState } from './catalog'
import { asset, safeDecode } from './route'

export const seoConfig = makeConfig({
  siteUrl: import.meta.env.VITE_SITE_URL,
  allowIndexing: import.meta.env.VITE_ALLOW_INDEXING,
  demoCatalog: import.meta.env.VITE_DEMO_CATALOG,
  contactsConfirmed: import.meta.env.VITE_CONTACTS_CONFIRMED,
})

const PRIVATE_TITLES: Record<string, string> = { '/cart': 'Корзина', '/checkout': 'Оформление заявки', '/account': 'Мои заявки' }
const LEGAL_TITLES: Record<string, string> = { '/privacy': 'Политика конфиденциальности', '/consent': 'Согласие на обработку персональных данных' }

export function routeInfo(path: string, search: string): RouteInfo {
  if (path === '/') return { kind: 'home' }
  if (path === '/service') return { kind: 'service' }
  if (path.startsWith('/admin')) return { kind: 'private', title: 'Админ-панель (демо)' }
  if (LEGAL_TITLES[path]) return { kind: 'private', title: LEGAL_TITLES[path] }
  if (isPrivatePath(path)) return { kind: 'private', title: PRIVATE_TITLES[path] ?? SITE_NAME }
  if (path === '/catalog') {
    const f = parseQuery(search)
    const cat = getCategory(f.cat), sub = getSub(f.cat, f.sub)
    return {
      kind: 'catalog', title: sub?.title ?? cat?.title, cat: cat?.slug, sub: sub?.slug,
      hasOtherFilters: !!(f.q || f.brands.length || f.min !== null || f.max !== null || f.inStock || f.sort !== 'name-asc' || f.view !== 'grid'),
    }
  }
  if (path.startsWith('/product/')) {
    const id = safeDecode(path.slice('/product/'.length))
    const p = getProduct(id)
    if (p) return { kind: 'product', name: p.name, brand: p.brand, article: p.article, categoryTitle: getCategory(p.category)?.title }
    // серверный каталог: пока карточка загружается, временные метаданные без индексации; после загрузки App применит итоговые
    return productState(id) === 'pending' ? { kind: 'private', title: SITE_NAME } : { kind: 'notFound' }
  }
  return { kind: 'notFound' }
}

const contacts = {
  phoneDisplay: CONTACTS.phoneDisplay, phoneHref: CONTACTS.phoneHref, servicePhoneHref: CONTACTS.servicePhoneHref,
  address: CONTACTS.address, hours: CONTACTS.hours, site: CONTACTS.site,
}

export const metaFor = (path: string, search: string): PageMeta => buildMeta(routeInfo(path, search), path, seoConfig, contacts)

function setMeta(attr: 'name' | 'property', key: string, value: string | null) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (value === null) { el?.remove(); return }
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el) }
  el.content = value
}

export function applyMeta(m: PageMeta) {
  document.title = m.title
  setMeta('name', 'description', m.description)
  setMeta('name', 'robots', m.robots)
  setMeta('property', 'og:title', m.title)
  setMeta('property', 'og:description', m.description)
  setMeta('property', 'og:type', m.ogType)
  setMeta('property', 'og:site_name', SITE_NAME)
  setMeta('property', 'og:locale', 'ru_RU')
  setMeta('property', 'og:url', m.canonical)
  setMeta('property', 'og:image', seoConfig.siteUrl ? `${seoConfig.siteUrl}/og.jpg` : new URL(asset('og.jpg'), window.location.origin).href)

  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (m.canonical) {
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = m.canonical
  } else link?.remove()

  document.head.querySelectorAll('script[data-seo="ld"]').forEach((s) => s.remove())
  for (const data of m.jsonLd) {
    const s = document.createElement('script')
    s.type = 'application/ld+json'
    s.dataset.seo = 'ld'
    s.textContent = JSON.stringify(data)
    document.head.appendChild(s)
  }
}
