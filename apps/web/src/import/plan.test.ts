import { describe, expect, it } from 'vitest'
import { CATALOG_CATEGORIES } from '@amaxi/demo-data'
import type { StockLevel } from '@amaxi/domain'
import { buildPlan, csvValue, guessMapping, importedId, mappingProblems, parseNumber, productKey, toCsv, validateRows, SAMPLE_ROWS, type CatalogItem, type Mapping } from './plan'
import type { Row } from './table'

const HEADER = ['Артикул', 'Название', 'Бренд', 'Категория', 'Подкатегория', 'Цена', 'Остаток в магазине', 'Остаток на складе']
const rowsOf = (lines: (string | number)[][], start = 2): Row[] => lines.map((l, i) => ({ line: start + i, cells: l.map((v) => ({ text: String(v) })) }))
const mapping: Mapping = guessMapping(HEADER)
const validate = (lines: (string | number)[][]) => validateRows(rowsOf(lines), mapping, CATALOG_CATEGORIES)

describe('сопоставление колонок', () => {
  it('угадывает поля по заголовкам, в том числе с другим регистром и «ё»', () => {
    expect(mapping).toEqual({ article: 0, name: 1, brand: 2, category: 3, sub: 4, price: 5, store: 6, warehouse: 7 })
    expect(guessMapping(['наименование', 'ПРОИЗВОДИТЕЛЬ', 'sku', 'Раздел', 'Цена, ₽'])).toMatchObject({ name: 0, brand: 1, article: 2, category: 3, price: 4, store: null })
  })
  it('сообщает о пропущенных обязательных полях и повторно выбранных колонках', () => {
    expect(mappingProblems(mapping)).toEqual([])
    const bad = { ...mapping, price: null, store: 0 }
    const p = mappingProblems(bad)
    expect(p.some((x) => x.includes('Цена'))).toBe(true)
    expect(p.some((x) => x.includes('Одна колонка'))).toBe(true)
  })
})

describe('проверка строк', () => {
  it('корректная строка', () => {
    const { valid, issues } = validate([['imp-a 1', ' Фильтр  масляный ', 'Демобренд', 'фильтры', 'Масляные', '1 290 ₽', '5', '']])
    expect(issues).toEqual([])
    expect(valid[0]).toMatchObject({ article: 'IMP-A1', name: 'Фильтр масляный', category: 'filters', sub: 'oil-filter', price: 1290, stock: { store: 5 } })
    expect(valid[0].stock.warehouse).toBeUndefined() // пустая ячейка - остаток не меняется
  })
  it.each([
    [['', 'Фильтр', 'Б', 'Фильтры', '', 100, 1, 1], 'Артикул', 'Пустой артикул'],
    [['A-1', '', 'Б', 'Фильтры', '', 100, 1, 1], 'Название', 'Не заполнено название'],
    [['A-1', 'Фильтр', '', 'Фильтры', '', 100, 1, 1], 'Бренд', 'Не заполнен бренд'],
    [['A-1', 'Фильтр', 'Б', 'Шины', '', 100, 1, 1], 'Категория', 'Нет такой категории'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', 'Колёса', 100, 1, 1], 'Подкатегория', 'нет такой подкатегории'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', 'дорого', 1, 1], 'Цена', 'Неверный формат числа'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', -5, 1, 1], 'Цена', 'не может быть отрицательной'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', '99,50', 1, 1], 'Цена', 'без копеек'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', 100, -2, 1], 'Остаток в магазине', 'Отрицательный остаток'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', 100, '1.5', 1], 'Остаток в магазине', 'целое число'],
    [['A-1', 'Фильтр', 'Б', 'Фильтры', '', 100, 1, 'много'], 'Остаток на складе', 'Неверный формат числа'],
    [['=HYPERLINK("x")', 'Фильтр', 'Б', 'Фильтры', '', 100, 1, 1], 'Артикул', 'похоже на формулу'],
    [['A-1', '@SUM(A1)', 'Б', 'Фильтры', '', 100, 1, 1], 'Название', 'похоже на формулу'],
    [['А-1 кириллица', 'Фильтр', 'Б', 'Фильтры', '', 100, 1, 1], 'Артикул', 'латиница'],
  ])('ошибка %#: поле «%s»', (line, field, msg) => {
    const { valid, issues } = validate([line])
    expect(valid).toEqual([])
    expect(issues.some((i) => i.field === field && i.message.includes(msg) && i.line === 2)).toBe(true)
  })
  it('ячейка с формулой из Excel - ошибка, а не вычисленное значение', () => {
    const rows: Row[] = [{ line: 2, cells: ['A-1', 'Фильтр', 'Б', 'Фильтры', '', '100', '1', '1'].map((t, i) => (i === 5 ? { text: t, formula: true } : { text: t })) }]
    const { issues } = validateRows(rows, mapping, CATALOG_CATEGORIES)
    expect(issues[0]).toMatchObject({ field: 'Цена', message: expect.stringContaining('формула') })
  })
  it('дубликаты ключа «артикул + бренд» с учётом нормализации: все такие строки - ошибки', () => {
    const { valid, issues } = validate([
      ['ABC-1', 'Фильтр', 'Демобренд', 'Фильтры', '', 100, 1, 1],
      ['abc 1', 'Фильтр 2', ' демобренд ', 'Фильтры', '', 200, 1, 1],
      ['ABC-1', 'Фильтр', 'Другой', 'Фильтры', '', 100, 1, 1],
    ])
    expect(valid.map((v) => v.line)).toEqual([4])
    expect(issues.filter((i) => i.message.startsWith('Дубликат')).map((i) => i.line)).toEqual([2, 3])
  })
  it('числа: пробелы, неразрывные пробелы, запятая, валюта', () => {
    expect(parseNumber('1\u00A0290,00 руб.')).toBe(1290)
    expect(parseNumber('12 345')).toBe(12345)
    expect(parseNumber('1e3')).toBeNull()
    expect(parseNumber('')).toBeNull()
  })
})

const catalog: CatalogItem[] = [
  { id: 'base1', article: 'TST-1', name: 'Базовый товар', brand: 'Brenta', category: 'filters', sub: 'oil-filter', price: 500, added: false },
  { id: 'imp-x', article: 'IMP-2', name: 'Импортированный', brand: 'Демобренд', category: 'filters', sub: '', price: 300, added: true },
]
const stock: StockLevel[] = [
  { productId: 'base1', locationId: 'store', onHand: 5, reserved: 2 },
  { productId: 'base1', locationId: 'warehouse', onHand: 10, reserved: 0 },
  { productId: 'imp-x', locationId: 'store', onHand: 1, reserved: 0 },
  { productId: 'imp-x', locationId: 'warehouse', onHand: 0, reserved: 0 },
]
const all = { addNew: true, updateExisting: true }
const plan = (lines: (string | number)[][], opts = all) => buildPlan(validate(lines).valid, catalog, stock, CATALOG_CATEGORIES, opts)

describe('план изменений', () => {
  it('новый товар: создание и остатки как корректировки от 0', () => {
    const p = plan([['NEW-1', 'Новый', 'Демобренд', 'Фильтры', '', 100, 3, 0]])
    expect(p.creates).toHaveLength(1)
    expect(p.creates[0].id).toBe(importedId(productKey('NEW-1', 'Демобренд')))
    expect(p.stockChanges).toEqual([expect.objectContaining({ locationId: 'store', from: 0, to: 3 })]) // склад 0 → без операции
  })
  it('существующий товар (артикул и бренд в другом написании): изменения цены и остатков', () => {
    const p = plan([['tst 1', 'Базовый товар', 'BRENTA', 'Фильтры', '', 550, 7, '']])
    expect(p.creates).toEqual([])
    expect(p.updates[0]).toMatchObject({ id: 'base1', changes: [{ field: 'Цена', from: '500 ₽', to: '550 ₽' }], patch: { price: 550 } })
    expect(p.stockChanges).toEqual([expect.objectContaining({ productId: 'base1', locationId: 'store', from: 5, to: 7 })])
  })
  it('без изменений - считается, но не попадает в план', () => {
    const p = plan([['TST-1', 'Базовый товар', 'Brenta', 'Фильтры', '', 500, 5, 10]])
    expect(p.unchanged).toBe(1)
    expect(p.updates).toEqual([]); expect(p.stockChanges).toEqual([])
  })
  it('остаток меньше резерва - строка пропускается с понятной причиной', () => {
    const p = plan([['TST-1', 'Базовый товар', 'Brenta', 'Фильтры', '', 500, 1, 10]])
    expect(p.skipped[0].reason).toMatch(/меньше резерва 2/)
    expect(p.stockChanges).toEqual([])
  })
  it('категория основного каталога не меняется (примечание), у импортированного - меняется', () => {
    const p = plan([
      ['TST-1', 'Базовый товар', 'Brenta', 'Аккумуляторы', '', 500, '', ''],
      ['IMP-2', 'Импортированный', 'Демобренд', 'Аккумуляторы', '', 300, '', ''],
    ])
    expect(p.notes[0].message).toMatch(/категория товара из основного каталога/)
    expect(p.updates).toEqual([expect.objectContaining({ id: 'imp-x', patch: { category: 'batteries', sub: '' } })])
  })
  it('режимы: без добавления и без обновления', () => {
    const lines = [['NEW-1', 'Новый', 'Демобренд', 'Фильтры', '', 100, 3, 0], ['TST-1', 'Базовый товар', 'Brenta', 'Фильтры', '', 999, '', '']]
    const p = plan(lines, { addNew: false, updateExisting: false })
    expect(p.creates).toEqual([]); expect(p.updates).toEqual([])
    expect(p.skipped.map((s) => s.reason)).toEqual(['Новый товар, добавление выключено', 'Товар уже есть, обновление выключено'])
  })
})

describe('выгрузка CSV', () => {
  it('нейтрализует формулы и экранирует разделители', () => {
    expect(csvValue('=1+1')).toBe("'=1+1")
    expect(csvValue('-5')).toBe("'-5")
    expect(csvValue('a;b')).toBe('"a;b"')
    expect(csvValue('a"b')).toBe('"a""b"')
  })
  it('пример файла проходит проверку без ошибок', () => {
    const { valid, issues } = validateRows(rowsOf(SAMPLE_ROWS.slice(1)), guessMapping(SAMPLE_ROWS[0].map(String)), CATALOG_CATEGORIES)
    expect(issues).toEqual([])
    expect(valid).toHaveLength(SAMPLE_ROWS.length - 1)
    expect(toCsv(SAMPLE_ROWS).startsWith('\uFEFFАртикул;')).toBe(true)
  })
})
