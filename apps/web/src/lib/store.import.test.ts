import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { CATALOG_CATEGORIES } from '@amaxi/demo-data'
import { buildPlan, guessMapping, validateRows, type CatalogItem } from '../import/plan'
import type { Row } from '../import/table'

// localStorage в памяти: стор читает и пишет его при импорте модуля
const mem = new Map<string, string>()
let failSave = false
vi.stubGlobal('window', {
  localStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => { if (failSave) throw new Error('quota'); mem.set(k, v) },
    removeItem: (k: string) => mem.delete(k),
  },
  addEventListener: () => {},
})

let store: typeof import('./store')
beforeAll(async () => { store = await import('./store') })
beforeEach(() => { failSave = false; store.inventoryStore.resetDemo() })

const HEADER = ['Артикул', 'Название', 'Бренд', 'Категория', 'Подкатегория', 'Цена', 'Остаток в магазине', 'Остаток на складе']
const makePlan = (lines: (string | number)[][]) => {
  const rows: Row[] = lines.map((l, i) => ({ line: i + 2, cells: l.map((v) => ({ text: String(v) })) }))
  const { valid } = validateRows(rows, guessMapping(HEADER), CATALOG_CATEGORIES)
  const s = store.inventoryStore.getState()
  const catalog: CatalogItem[] = store.getProducts().map((p) => ({ id: p.id, article: p.article, name: p.name, brand: p.brand, category: p.category, sub: p.sub, price: p.price, added: store.isImported(p.id) }))
  return buildPlan(valid, catalog, s.stock, CATALOG_CATEGORIES, { addNew: true, updateExisting: true })
}

describe('применение импорта', () => {
  it('добавляет товары в общий каталог, остатки - корректировками в историю, сохраняет', () => {
    const base = store.getProducts()[0]
    const plan = makePlan([
      ['NEW-100', 'Новый фильтр', 'Демобренд', 'Фильтры', 'Масляные', 450, 5, 12],
      [base.article, base.name, base.brand, 'Фильтры', '', base.price + 10, '', ''],
    ])
    const res = store.inventoryStore.applyImport(plan, 'test.csv')
    expect(res).toEqual({ ok: true, created: 1, updated: 1, adjustments: 2 })
    const p = store.getProducts().find((x) => x.article === 'NEW-100')!
    expect(p).toMatchObject({ name: 'Новый фильтр', category: 'filters', sub: 'oil-filter', price: 450, compatibility: 'unknown' })
    expect(store.getProducts().find((x) => x.id === base.id)!.price).toBe(base.price + 10)
    const s = store.inventoryStore.getState()
    expect(s.stock.filter((x) => x.productId === p.id).map((x) => x.onHand)).toEqual([5, 12])
    expect(s.movements.slice(0, 2).map((m) => [m.type, m.before, m.after, m.reason])).toEqual([['adjustment', 0, 12, 'Импорт каталога'], ['adjustment', 0, 5, 'Импорт каталога']])
    expect(JSON.parse(mem.get('amaxi-demo-inventory')!).addedProducts).toHaveLength(1)
  })

  it('повторный импорт того же файла ничего не меняет', () => {
    const lines = [['NEW-100', 'Новый фильтр', 'Демобренд', 'Фильтры', 'Масляные', 450, 5, 12]]
    store.inventoryStore.applyImport(makePlan(lines), 'test.csv')
    const again = makePlan(lines)
    expect(again.unchanged).toBe(1)
    expect(again.creates).toEqual([]); expect(again.stockChanges).toEqual([])
  })

  it('складские операции работают с новыми товарами', () => {
    store.inventoryStore.applyImport(makePlan([['NEW-100', 'Новый фильтр', 'Демобренд', 'Фильтры', '', 450, 5, 0]]), 'test.csv')
    const id = store.getProducts().find((x) => x.article === 'NEW-100')!.id
    const r = store.inventoryStore.dispatch({ type: 'transfer', productId: id, from: 'store', to: 'warehouse', quantity: 2 })
    expect(r.ok).toBe(true)
  })

  it('атомарность: при ошибке корректировки ничего не меняется', () => {
    const before = JSON.stringify(store.inventoryStore.getState())
    const plan = makePlan([['NEW-100', 'Новый фильтр', 'Демобренд', 'Фильтры', '', 450, 5, 3]])
    plan.stockChanges[1] = { ...plan.stockChanges[1], to: -1 } // испорченная операция в середине пакета
    const res = store.inventoryStore.applyImport(plan, 'test.csv')
    expect(res.ok).toBe(false)
    expect(JSON.stringify(store.inventoryStore.getState())).toBe(before)
  })

  it('если браузер не сохранил - состояние в памяти не меняется', () => {
    const before = store.inventoryStore.getState()
    failSave = true
    const res = store.inventoryStore.applyImport(makePlan([['NEW-100', 'Новый фильтр', 'Демобренд', 'Фильтры', '', 450, 5, 3]]), 'test.csv')
    expect(res.ok).toBe(false)
    expect(store.inventoryStore.getState()).toBe(before)
  })
})
