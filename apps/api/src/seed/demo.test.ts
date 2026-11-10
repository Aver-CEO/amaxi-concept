import { describe, expect, it } from 'vitest'
import { buildDemoSeed, stableUuid } from './demo'

describe('тестовые данные для БД', () => {
  const s = buildDemoSeed()

  it('UUID детерминированы и корректного формата', () => {
    expect(stableUuid('x')).toBe(stableUuid('x'))
    expect(stableUuid('x')).not.toBe(stableUuid('y'))
    expect(stableUuid('x')).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('полный набор без дублей', () => {
    expect(s.products).toHaveLength(42)
    expect(s.categories).toHaveLength(8 + 26)
    expect(new Set(s.products.map((p) => p.articleNorm)).size).toBe(42)
    expect(s.stock).toHaveLength(84)
  })

  it('цены в копейках, категории — подкатегории (листья)', () => {
    const p = s.products.find((x) => x.article === 'TST-FLT-CAB-C1')!
    expect(p.priceMinor).toBe(69_000)
    const leafIds = new Set(s.categories.filter((c) => c.parentId).map((c) => c.id))
    expect(s.products.every((x) => leafIds.has(x.categoryId))).toBe(true)
  })

  it('бренд не дублируется в характеристиках', () => {
    expect(s.attributes.some((a) => a.name === 'Бренд')).toBe(false)
  })
})
