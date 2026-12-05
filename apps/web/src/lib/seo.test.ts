import { describe, expect, it } from 'vitest'
import { buildMeta, isPrivatePath, makeConfig, normalizeSiteUrl, robotsTxt, sitemapPaths, sitemapXml, type Contacts } from './seo'

const contacts: Contacts = {
  phoneDisplay: '+7 (988) 155-55-52', phoneHref: 'tel:+79881555552', servicePhoneHref: 'tel:+79284399255',
  address: 'г. Крымск, ул. Луначарского, 255', hours: 'Ежедневно, 09:00-19:00', site: 'https://amaxi.ru',
}
const demo = makeConfig({}) // как сейчас: домен не задан
const prod = makeConfig({ siteUrl: 'https://example.ru/', allowIndexing: 'true', contactsConfirmed: 'true' })
const prodRealCatalog = makeConfig({ siteUrl: 'https://example.ru', allowIndexing: 'true', demoCatalog: 'false' })

describe('конфигурация', () => {
  it('без домена индексация закрыта, даже если флаг включён', () => {
    expect(makeConfig({ allowIndexing: 'true' }).allowIndexing).toBe(false)
    expect(demo).toEqual({ siteUrl: '', allowIndexing: false, demoCatalog: true, contactsConfirmed: false })
  })
  it('нормализует домен и отбрасывает мусор', () => {
    expect(normalizeSiteUrl('https://example.ru///')).toBe('https://example.ru')
    expect(normalizeSiteUrl('example.ru')).toBe('')
    expect(normalizeSiteUrl('javascript:alert(1)')).toBe('')
  })
  it('служебные маршруты', () => {
    for (const p of ['/admin', '/admin/stock', '/cart', '/checkout', '/account']) expect(isPrivatePath(p)).toBe(true)
    for (const p of ['/', '/catalog', '/service', '/cartography']) expect(isPrivatePath(p)).toBe(false)
  })
})

describe('метаданные', () => {
  it('сейчас (демо): всё noindex, без canonical и Schema.org', () => {
    for (const r of [{ kind: 'home' }, { kind: 'service' }] as const) {
      const m = buildMeta(r, '/', demo, contacts)
      expect(m.robots).toBe('noindex, nofollow')
      expect(m.canonical).toBeNull()
      expect(m.jsonLd).toEqual([])
    }
  })
  it('у страниц уникальные title и description', () => {
    const pages = [
      buildMeta({ kind: 'home' }, '/', prod, contacts),
      buildMeta({ kind: 'service' }, '/service', prod, contacts),
      buildMeta({ kind: 'catalog', hasOtherFilters: false }, '/catalog', prod),
      buildMeta({ kind: 'catalog', title: 'Фильтры', cat: 'filters', hasOtherFilters: false }, '/catalog', prod),
      buildMeta({ kind: 'product', name: 'Фильтр салонный', brand: 'Tempro', article: 'TST-1' }, '/product/t1', prod),
    ]
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length)
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length)
    for (const p of pages) expect(p.description.length).toBeLessThanOrEqual(170)
  })
  it('прод: главная и сервис индексируются, canonical абсолютный', () => {
    const m = buildMeta({ kind: 'service' }, '/service', prod, contacts)
    expect(m.robots).toBe('index, follow')
    expect(m.canonical).toBe('https://example.ru/service')
  })
  it('демо-каталог и товары закрыты даже в проде', () => {
    expect(buildMeta({ kind: 'catalog', hasOtherFilters: false }, '/catalog', prod).robots).toBe('noindex, nofollow')
    expect(buildMeta({ kind: 'product', name: 'a', brand: 'b', article: 'c' }, '/product/x', prod).robots).toBe('noindex, nofollow')
  })
  it('настоящий каталог: категория индексируется, фильтры и поиск - нет; canonical без лишних параметров', () => {
    const cat = buildMeta({ kind: 'catalog', title: 'Фильтры', cat: 'filters', sub: 'oil-filter', hasOtherFilters: false }, '/catalog', prodRealCatalog)
    expect(cat.robots).toBe('index, follow')
    expect(cat.canonical).toBe('https://example.ru/catalog?cat=filters&sub=oil-filter')
    expect(buildMeta({ kind: 'catalog', cat: 'filters', hasOtherFilters: true }, '/catalog', prodRealCatalog).robots).toBe('noindex, nofollow')
  })
  it('служебные и 404 - noindex всегда', () => {
    expect(buildMeta({ kind: 'private', title: 'Корзина' }, '/cart', prod).robots).toBe('noindex, nofollow')
    expect(buildMeta({ kind: 'notFound' }, '/x', prod).robots).toBe('noindex, nofollow')
  })
})

describe('Schema.org', () => {
  it('только при подтверждённых контактах', () => {
    const unconfirmed = makeConfig({ siteUrl: 'https://example.ru', allowIndexing: 'true' })
    expect(buildMeta({ kind: 'home' }, '/', unconfirmed, contacts).jsonLd).toEqual([])
    expect(buildMeta({ kind: 'home' }, '/', prod, contacts).jsonLd).toHaveLength(1)
  })
  it('без цен, наличия, рейтингов и отзывов; у сервиса свой телефон', () => {
    const [store] = buildMeta({ kind: 'home' }, '/', prod, contacts).jsonLd
    const [service] = buildMeta({ kind: 'service' }, '/service', prod, contacts).jsonLd
    const json = JSON.stringify([store, service])
    expect(json).not.toMatch(/offers|price|availability|aggregateRating|review/i)
    expect(store).toMatchObject({ '@type': 'AutoPartsStore', telephone: '+79881555552' })
    expect(service).toMatchObject({ '@type': 'AutoRepair', telephone: '+79284399255' })
  })
  it('товары не получают Product-разметку', () => {
    expect(buildMeta({ kind: 'product', name: 'a', brand: 'b', article: 'c' }, '/product/x', prodRealCatalog).jsonLd).toEqual([])
  })
})

describe('robots.txt и sitemap', () => {
  it('демо: Disallow всё, sitemap пуст', () => {
    expect(robotsTxt(demo)).toMatch(/User-agent: \*\nDisallow: \/\n/)
    expect(sitemapPaths(demo)).toEqual([])
  })
  it('прод: закрыты служебные разделы и демо-каталог, есть ссылка на sitemap', () => {
    const r = robotsTxt(prod)
    for (const p of ['/admin', '/cart', '/checkout', '/account', '/catalog', '/product/']) expect(r).toContain(`Disallow: ${p}`)
    expect(r).toContain('Sitemap: https://example.ru/sitemap.xml')
    expect(sitemapPaths(prod)).toEqual(['/', '/service'])
  })
  it('sitemap - корректный XML с абсолютными адресами', () => {
    const x = sitemapXml(prodRealCatalog, sitemapPaths(prodRealCatalog, ['/catalog?cat=filters&sub=oil']))
    expect(x).toContain('<loc>https://example.ru/catalog?cat=filters&amp;sub=oil</loc>')
    expect(x.startsWith('<?xml')).toBe(true)
  })
})
