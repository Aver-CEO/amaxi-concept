/**
 * SEO: метаданные страниц, robots.txt, sitemap и Schema.org.
 * Чистые функции без браузера и import.meta.env - их используют и сайт (apps/web/src/App.tsx),
 * и сборка (vite.config.ts), и тесты. Конфигурация приходит параметром, см. seo-config.ts.
 *
 * Принципы:
 *  - пока каталог демонстрационный, каталог и карточки товаров закрыты от индексации (noindex) и не попадают в sitemap;
 *  - служебные страницы (/admin, /cart, /checkout, /account) закрыты всегда;
 *  - canonical и абсолютные URL появляются только при заданном домене (VITE_SITE_URL);
 *  - Schema.org - только организация с подтверждёнными контактами, без цен, наличия и отзывов.
 */

export type SeoConfig = {
  /** Домен без завершающего слэша, например https://amaxi.ru. Пусто - домен не задан. */
  siteUrl: string
  /** Разрешена ли индексация вообще. Без домена всегда false. */
  allowIndexing: boolean
  /** Каталог содержит тестовые товары - не индексировать каталог и карточки. */
  demoCatalog: boolean
  /** Контакты подтверждены владельцем - можно отдавать их в Schema.org. */
  contactsConfirmed: boolean
}

export const SITE_NAME = 'AMAXI'
const ROBOTS_INDEX = 'index, follow'
const ROBOTS_NOINDEX = 'noindex, nofollow'

/** Маршруты, которые не индексируются никогда. */
export const PRIVATE_PREFIXES = ['/admin', '/cart', '/checkout', '/account'] as const

export const normalizeSiteUrl = (raw: string | undefined | null): string => {
  const v = (raw ?? '').trim().replace(/\/+$/, '')
  return /^https?:\/\/[^\s/]+\.[^\s/]+/i.test(v) ? v : ''
}

export function makeConfig(env: { siteUrl?: string; allowIndexing?: string; demoCatalog?: string; contactsConfirmed?: string }): SeoConfig {
  const siteUrl = normalizeSiteUrl(env.siteUrl)
  return {
    siteUrl,
    allowIndexing: env.allowIndexing === 'true' && !!siteUrl,
    demoCatalog: env.demoCatalog !== 'false', // по умолчанию - демо
    contactsConfirmed: env.contactsConfirmed === 'true',
  }
}

export const isPrivatePath = (path: string) => PRIVATE_PREFIXES.some((p) => path === p || path.startsWith(p + '/'))

export type RouteInfo =
  | { kind: 'home' }
  | { kind: 'service' }
  | { kind: 'catalog'; title?: string; cat?: string; sub?: string; hasOtherFilters: boolean }
  | { kind: 'product'; name: string; brand: string; article: string; categoryTitle?: string }
  | { kind: 'private'; title: string }
  | { kind: 'notFound' }

export type Contacts = {
  phoneDisplay: string; phoneHref: string; servicePhoneHref: string; address: string; hours: string; site: string
}

export type PageMeta = {
  title: string
  description: string
  robots: string
  canonical: string | null
  ogType: 'website' | 'product'
  jsonLd: object[]
}

const clip = (s: string, n = 160) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…')

export function buildMeta(route: RouteInfo, path: string, cfg: SeoConfig, contacts?: Contacts): PageMeta {
  const abs = (p: string) => (cfg.siteUrl ? cfg.siteUrl + p : null)
  const indexable = (ok: boolean) => (cfg.allowIndexing && ok ? ROBOTS_INDEX : ROBOTS_NOINDEX)

  switch (route.kind) {
    case 'home':
      return {
        title: 'AMAXI: автозапчасти и автосервис в Крымске',
        description: 'Магазин автозапчастей и автосервис AMAXI в Крымске: подбор по артикулу, VIN и автомобилю, расходники, ходовая, автохимия. Запись на ремонт и ТО.',
        robots: indexable(true),
        canonical: abs('/'),
        ogType: 'website',
        jsonLd: cfg.allowIndexing && cfg.contactsConfirmed && contacts ? [organizationJsonLd(contacts, cfg)] : [],
      }
    case 'service':
      return {
        title: 'Автосервис AMAXI в Крымске: запись на ремонт и ТО',
        description: 'Автосервис AMAXI в Крымске: слесарные работы, ТО, автоэлектрика, кондиционеры, кузовной ремонт, стёкла и тонировка. Запись онлайн и по телефону.',
        robots: indexable(true),
        canonical: abs('/service'),
        ogType: 'website',
        jsonLd: cfg.allowIndexing && cfg.contactsConfirmed && contacts ? [serviceJsonLd(contacts, cfg)] : [],
      }
    case 'catalog': {
      const q = new URLSearchParams()
      if (route.cat) q.set('cat', route.cat)
      if (route.cat && route.sub) q.set('sub', route.sub)
      const canonicalPath = '/catalog' + (q.toString() ? `?${q}` : '')
      const name = route.title ?? 'Каталог автозапчастей'
      return {
        title: route.title ? `${route.title} | каталог AMAXI` : 'Каталог автозапчастей | AMAXI, Крымск',
        description: clip(`${name} в магазине AMAXI, Крымск: поиск по артикулу и OEM-номеру, фильтры по бренду, цене и наличию. Применимость к автомобилю проверяет специалист.`),
        // поиск, бренд, цена, сортировка - дубли: не индексируем; демо-каталог - не индексируем вовсе
        robots: indexable(!cfg.demoCatalog && !route.hasOtherFilters),
        canonical: abs(canonicalPath),
        ogType: 'website',
        jsonLd: [],
      }
    }
    case 'product':
      return {
        title: `${route.name} ${route.brand}, арт. ${route.article} | AMAXI`,
        description: clip(`${route.name} ${route.brand}, артикул ${route.article}${route.categoryTitle ? `, раздел «${route.categoryTitle}»` : ''}. Магазин автозапчастей AMAXI в Крымске. Применимость к вашему автомобилю проверит специалист.`),
        robots: indexable(!cfg.demoCatalog),
        canonical: abs(path),
        ogType: 'product',
        jsonLd: [], // без Product/Offer: цены и наличие тестовые
      }
    case 'private':
      return { title: `${route.title} | AMAXI`, description: 'AMAXI: автозапчасти и автосервис в Крымске.', robots: ROBOTS_NOINDEX, canonical: null, ogType: 'website', jsonLd: [] }
    case 'notFound':
      return { title: 'Страница не найдена | AMAXI', description: 'Такой страницы нет. Перейдите в каталог или на главную AMAXI.', robots: ROBOTS_NOINDEX, canonical: null, ogType: 'website', jsonLd: [] }
  }
}

/* ---------- Schema.org: только подтверждённые сведения об организации ---------- */

const ADDRESS = { '@type': 'PostalAddress', streetAddress: 'ул. Луначарского, 255', addressLocality: 'Крымск', addressRegion: 'Краснодарский край', addressCountry: 'RU' }
const HOURS = [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], opens: '09:00', closes: '19:00' }]
const tel = (href: string) => href.replace(/^tel:/, '')

export function organizationJsonLd(c: Contacts, cfg: SeoConfig): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoPartsStore',
    '@id': `${cfg.siteUrl}/#store`,
    name: SITE_NAME,
    url: `${cfg.siteUrl}/`,
    telephone: tel(c.phoneHref),
    address: ADDRESS,
    openingHoursSpecification: HOURS,
  }
}

export function serviceJsonLd(c: Contacts, cfg: SeoConfig): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'AutoRepair',
    '@id': `${cfg.siteUrl}/service#service`,
    name: `Автосервис ${SITE_NAME}`,
    url: `${cfg.siteUrl}/service`,
    telephone: tel(c.servicePhoneHref),
    address: ADDRESS,
    openingHoursSpecification: HOURS,
    parentOrganization: { '@id': `${cfg.siteUrl}/#store` },
  }
}

/* ---------- robots.txt и sitemap.xml (генерируются при сборке) ---------- */

export function robotsTxt(cfg: SeoConfig): string {
  if (!cfg.allowIndexing)
    return ['# Демонстрационная версия: индексация закрыта.', '# Открывается переменными VITE_SITE_URL и VITE_ALLOW_INDEXING=true (см. docs/SEO.md).', 'User-agent: *', 'Disallow: /', ''].join('\n')
  const lines = ['User-agent: *', ...PRIVATE_PREFIXES.map((p) => `Disallow: ${p}`)]
  if (cfg.demoCatalog) lines.push('Disallow: /catalog', 'Disallow: /product/')
  lines.push('', `Sitemap: ${cfg.siteUrl}/sitemap.xml`, '')
  return lines.join('\n')
}

/** Индексируемые страницы. Каталог и товары - только когда данные настоящие. */
export function sitemapPaths(cfg: SeoConfig, catalogPaths: string[] = []): string[] {
  if (!cfg.allowIndexing) return []
  return ['/', '/service', ...(cfg.demoCatalog ? [] : ['/catalog', ...catalogPaths])]
}

export function sitemapXml(cfg: SeoConfig, paths: string[]): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  const urls = paths.map((p) => `  <url><loc>${esc(cfg.siteUrl + p)}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
