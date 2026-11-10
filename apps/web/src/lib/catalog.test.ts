import { describe, expect, it } from 'vitest'
import { buildSearch, filterProducts, matchesQuery, parseQuery, type CatalogQuery } from './catalog'
import { PRODUCTS } from '../data/products'

const base = parseQuery('')
const q = (patch: Partial<CatalogQuery>) => filterProducts({ ...base, ...patch })

describe('поиск по каталогу', () => {
  const oil = PRODUCTS.find((p) => p.article === 'TST-FLT-OIL-A1')!

  it('находит по артикулу без учёта регистра и дефисов', () => {
    expect(matchesQuery(oil, 'tst-flt-oil-a1')).toBe(true)
    expect(matchesQuery(oil, 'TSTFLTOILA1')).toBe(true)
  })
  it('находит по OEM-номеру и названию', () => {
    expect(matchesQuery(oil, oil.oem[0].toLowerCase())).toBe(true)
    expect(matchesQuery(oil, 'фильтр масляный')).toBe(true)
  })
  it('не находит несуществующее', () => {
    expect(q({ q: 'NOPE-000' })).toHaveLength(0)
  })
})

describe('фильтры и сортировка', () => {
  it('все 42 тестовых товара без фильтров', () => {
    expect(q({})).toHaveLength(42)
  })
  it('категория, подкатегория, бренд, цена', () => {
    expect(q({ cat: 'filters' }).every((p) => p.category === 'filters')).toBe(true)
    expect(q({ cat: 'filters', sub: 'cabin-filter' })).toHaveLength(2)
    expect(q({ brands: ['Tempro'] }).every((p) => p.brand === 'Tempro')).toBe(true)
    expect(q({ min: 500, max: 600 }).every((p) => p.price >= 500 && p.price <= 600)).toBe(true)
  })
  it('сортирует по цене в обе стороны', () => {
    const asc = q({ sort: 'price-asc' }).map((p) => p.price)
    expect(asc).toEqual([...asc].sort((a, b) => a - b))
    const desc = q({ sort: 'price-desc' }).map((p) => p.price)
    expect(desc).toEqual([...desc].sort((a, b) => b - a))
  })
})

describe('состояние фильтров в URL', () => {
  it('buildSearch и parseQuery взаимно обратимы', () => {
    const f: CatalogQuery = { ...base, q: 'масло', cat: 'oils', sub: 'engine-oil', brands: ['Norden'], min: 100, max: 5000, inStock: true, sort: 'price-desc', view: 'list' }
    expect(parseQuery(buildSearch(f))).toEqual(f)
  })
  it('игнорирует мусор в URL', () => {
    expect(parseQuery('?cat=hack&min=-5&max=abc&sort=evil&view=3d')).toMatchObject({ cat: '', min: null, max: null, sort: 'name-asc', view: 'grid' })
  })
})
