/**
 * Импорт каталога: сопоставление колонок, проверка строк, план изменений.
 * Чистые функции: на вход - таблица и текущий каталог, на выход - план. Ничего не сохраняют.
 * Применение плана - inventoryStore.applyImport (lib/store.ts), остатки - через корректировки applyBatch.
 */
import { normalizeCode, type LocationId, type StockLevel } from '@amaxi/domain'
import type { CatalogCategory } from '@amaxi/demo-data'
import type { Cell, Row } from './table'
import { LIMITS } from './table'

export type FieldKey = 'article' | 'name' | 'brand' | 'category' | 'sub' | 'price' | 'store' | 'warehouse'

export const FIELDS: { key: FieldKey; label: string; required: boolean; hint: string; aliases: string[] }[] = [
  { key: 'article', label: 'Артикул', required: true, hint: 'латиница, цифры, дефис', aliases: ['артикул', 'article', 'sku', 'код', 'артикул товара', 'part number', 'номер'] },
  { key: 'name', label: 'Название', required: true, hint: 'от 2 до 160 символов', aliases: ['название', 'наименование', 'name', 'товар', 'наименование товара'] },
  { key: 'brand', label: 'Бренд', required: true, hint: 'производитель', aliases: ['бренд', 'brand', 'производитель', 'марка', 'manufacturer'] },
  { key: 'category', label: 'Категория', required: true, hint: 'как в каталоге: «Фильтры», «Аккумуляторы»…', aliases: ['категория', 'category', 'раздел', 'группа'] },
  { key: 'sub', label: 'Подкатегория', required: false, hint: 'необязательно', aliases: ['подкатегория', 'подраздел', 'subcategory', 'подгруппа'] },
  { key: 'price', label: 'Цена, ₽', required: true, hint: 'целое число рублей', aliases: ['цена', 'price', 'стоимость', 'цена руб', 'цена, ₽', 'цена, руб', 'розница'] },
  { key: 'store', label: 'Остаток в магазине', required: false, hint: 'целое число от 0; если пусто, не менять', aliases: ['остаток в магазине', 'магазин', 'остаток магазин', 'store', 'в магазине'] },
  { key: 'warehouse', label: 'Остаток на складе', required: false, hint: 'целое число от 0; если пусто, не менять', aliases: ['остаток на складе', 'склад', 'остаток склад', 'warehouse', 'на складе'] },
]

/** Номер колонки файла для каждого поля; null - поле не загружается. */
export type Mapping = Record<FieldKey, number | null>

const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim()

export function guessMapping(header: string[]): Mapping {
  const m = Object.fromEntries(FIELDS.map((f) => [f.key, null])) as Mapping
  const used = new Set<number>()
  for (const f of FIELDS) {
    const idx = header.findIndex((h, i) => !used.has(i) && f.aliases.some((a) => norm(h) === norm(a)))
    if (idx >= 0) { m[f.key] = idx; used.add(idx) }
  }
  return m
}

export function mappingProblems(m: Mapping): string[] {
  const out: string[] = []
  for (const f of FIELDS) if (f.required && m[f.key] === null) out.push(`Выберите колонку для поля «${f.label}»`)
  const seen = new Map<number, string>()
  for (const f of FIELDS) {
    const col = m[f.key]
    if (col === null) continue
    if (seen.has(col)) out.push(`Одна колонка выбрана для полей «${seen.get(col)}» и «${f.label}»`)
    else seen.set(col, f.label)
  }
  return out
}

/* ---------------- проверка строк ---------------- */

export type CleanRow = {
  line: number
  key: string
  article: string; name: string; brand: string
  category: string; sub: string
  price: number
  stock: Partial<Record<LocationId, number>>
}
export type RowIssue = { line: number; field: string; message: string; value: string }

/** Ключ сопоставления: артикул без разделителей и регистра + бренд без регистра и лишних пробелов. */
export const productKey = (article: string, brand: string) =>
  `${normalizeCode(article)}|${brand.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim()}`

const ARTICLE_RE = /^[A-Z0-9][A-Z0-9\-./]{1,39}$/
// Похоже на формулу Excel/LibreOffice - такие значения не принимаем (защита от CSV-инъекций при последующей выгрузке).
const FORMULA_LIKE = /^[=+@\t\r]/

// eslint-disable-next-line no-control-regex -- удаляем управляющие символы из ячеек
const cleanText = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim()

/** Число из ячейки: пробелы-разделители тысяч, запятая или точка, «₽»/«руб.» в конце. null - не число. */
export function parseNumber(raw: string): number | null {
  const s = raw.replace(/[\s\u00A0\u202F]/g, '').replace(/(₽|руб\.?|р\.)$/i, '').replace(',', '.')
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

export function findCategory(categories: CatalogCategory[], raw: string) {
  const n = norm(raw)
  return categories.find((c) => norm(c.title) === n || norm(c.slug) === n)
}

export function validateRows(rows: Row[], m: Mapping, categories: CatalogCategory[]): { valid: CleanRow[]; issues: RowIssue[] } {
  const issues: RowIssue[] = []
  const candidates: CleanRow[] = []

  for (const row of rows) {
    const rowIssues: RowIssue[] = []
    const add = (field: string, message: string, value = '') => rowIssues.push({ line: row.line, field, message, value: value.slice(0, 80) })
    const cell = (k: FieldKey): Cell | null => (m[k] === null ? null : row.cells[m[k]!] ?? { text: '' })
    const text = (k: FieldKey, label: string): string | null => {
      const c = cell(k)
      if (!c) return null
      if (c.formula) { add(label, 'В ячейке формула. Вставьте значения вместо формул', c.text); return null }
      if (c.text.length > LIMITS.cellChars) { add(label, `Слишком длинное значение (больше ${LIMITS.cellChars} символов)`, c.text); return null }
      const v = cleanText(c.text)
      if (FORMULA_LIKE.test(v)) { add(label, 'Значение начинается с =, + или @ и похоже на формулу', v); return null }
      return v
    }

    const article = (text('article', 'Артикул') ?? '').toUpperCase().replace(/\s+/g, '')
    const name = text('name', 'Название') ?? ''
    const brand = text('brand', 'Бренд') ?? ''
    const catRaw = text('category', 'Категория') ?? ''
    const subRaw = text('sub', 'Подкатегория') ?? ''
    const priceRaw = text('price', 'Цена') ?? ''

    if (!article) { if (!rowIssues.some((i) => i.field === 'Артикул')) add('Артикул', 'Пустой артикул') }
    else if (!ARTICLE_RE.test(article)) add('Артикул', 'Артикул: латиница, цифры, дефис, точка или слэш, от 2 до 40 символов', article)
    if (!name) { if (!rowIssues.some((i) => i.field === 'Название')) add('Название', 'Не заполнено название') }
    else if (name.length < 2 || name.length > 160) add('Название', 'Название: от 2 до 160 символов', name)
    if (!brand) { if (!rowIssues.some((i) => i.field === 'Бренд')) add('Бренд', 'Не заполнен бренд') }
    else if (brand.length > 60) add('Бренд', 'Бренд: не длиннее 60 символов', brand)

    const cat = catRaw ? findCategory(categories, catRaw) : undefined
    if (!catRaw) { if (!rowIssues.some((i) => i.field === 'Категория')) add('Категория', 'Не заполнена категория') }
    else if (!cat) add('Категория', `Нет такой категории. Допустимо: ${categories.map((c) => c.title).join(', ')}`, catRaw)
    let sub = ''
    if (subRaw && cat) {
      const s = cat.subs.find((x) => norm(x.title) === norm(subRaw) || norm(x.slug) === norm(subRaw))
      if (!s) add('Подкатегория', `В категории «${cat.title}» нет такой подкатегории`, subRaw)
      else sub = s.slug
    }

    let price = NaN
    if (!priceRaw) { if (!rowIssues.some((i) => i.field === 'Цена')) add('Цена', 'Не заполнена цена') }
    else {
      const n = parseNumber(priceRaw)
      if (n === null) add('Цена', 'Неверный формат числа', priceRaw)
      else if (n < 0) add('Цена', 'Цена не может быть отрицательной', priceRaw)
      else if (!Number.isInteger(n)) add('Цена', 'Цена: целое число рублей, без копеек', priceRaw)
      else if (n > 10_000_000) add('Цена', 'Цена больше 10 000 000 ₽', priceRaw)
      else price = n
    }

    const stock: Partial<Record<LocationId, number>> = {}
    for (const [k, label] of [['store', 'Остаток в магазине'], ['warehouse', 'Остаток на складе']] as const) {
      const v = text(k, label)
      if (v === null || v === '') continue // колонка не выбрана или ячейка пустая - остаток не меняется
      const n = parseNumber(v)
      if (n === null) add(label, 'Неверный формат числа', v)
      else if (n < 0) add(label, 'Отрицательный остаток', v)
      else if (!Number.isInteger(n)) add(label, 'Остаток: целое число', v)
      else if (n > 1_000_000) add(label, 'Остаток больше 1 000 000', v)
      else stock[k] = n
    }

    if (rowIssues.length) { issues.push(...rowIssues); continue }
    candidates.push({ line: row.line, key: productKey(article, brand), article, name, brand, category: cat!.slug, sub, price, stock })
  }

  // дубликаты ключа внутри файла: все такие строки - ошибочные, чтобы ни одна не перезаписала другую молча
  const byKey = new Map<string, number[]>()
  for (const r of candidates) byKey.set(r.key, [...(byKey.get(r.key) ?? []), r.line])
  const valid: CleanRow[] = []
  for (const r of candidates) {
    const lines = byKey.get(r.key)!
    if (lines.length > 1) issues.push({ line: r.line, field: 'Артикул + бренд', message: `Дубликат: тот же артикул и бренд в строках ${lines.join(', ')}`, value: `${r.article} / ${r.brand}` })
    else valid.push(r)
  }
  issues.sort((a, b) => a.line - b.line)
  return { valid, issues }
}

/* ---------------- план изменений ---------------- */

export type CatalogItem = { id: string; article: string; name: string; brand: string; category: string; sub: string; price: number; added: boolean }
export type FieldChange = { field: 'Название' | 'Цена' | 'Категория' | 'Подкатегория'; from: string; to: string }
export type StockChange = { productId: string; label: string; locationId: LocationId; from: number; to: number; line: number }

export type ImportPlan = {
  creates: (CleanRow & { id: string })[]
  updates: { id: string; line: number; label: string; added: boolean; changes: FieldChange[]; patch: { name?: string; price?: number; category?: string; sub?: string } }[]
  stockChanges: StockChange[]
  unchanged: number
  skipped: { line: number; reason: string }[]
  notes: { line: number; message: string }[]
}

export type ImportOptions = { addNew: boolean; updateExisting: boolean }

const fmt = (n: number) => n.toLocaleString('ru-RU')

/** Стабильный id нового товара из ключа: повторный импорт того же товара найдёт его, а не создаст копию. */
export function importedId(key: string): string {
  let h = 2166136261
  for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) }
  return `imp-${(h >>> 0).toString(36)}-${normalizeCode(key.split('|')[0]).toLowerCase().slice(0, 24)}`
}

export function buildPlan(
  rows: CleanRow[], catalog: CatalogItem[], stock: StockLevel[], categories: CatalogCategory[], opts: ImportOptions,
): ImportPlan {
  const byKey = new Map(catalog.map((p) => [productKey(p.article, p.brand), p]))
  const level = (id: string, loc: LocationId) => stock.find((s) => s.productId === id && s.locationId === loc) ?? { onHand: 0, reserved: 0 }
  const catTitle = (slug: string) => categories.find((c) => c.slug === slug)?.title ?? slug
  const subTitle = (cat: string, sub: string) => categories.find((c) => c.slug === cat)?.subs.find((s) => s.slug === sub)?.title ?? 'нет'
  const plan: ImportPlan = { creates: [], updates: [], stockChanges: [], unchanged: 0, skipped: [], notes: [] }

  for (const r of rows) {
    const existing = byKey.get(r.key)
    if (!existing) {
      if (!opts.addNew) { plan.skipped.push({ line: r.line, reason: 'Новый товар, добавление выключено' }); continue }
      const id = importedId(r.key)
      plan.creates.push({ ...r, id })
      for (const loc of ['store', 'warehouse'] as const)
        if ((r.stock[loc] ?? 0) > 0) plan.stockChanges.push({ productId: id, label: `${r.article} ${r.name}`, locationId: loc, from: 0, to: r.stock[loc]!, line: r.line })
      continue
    }

    const changes: FieldChange[] = []
    const patch: ImportPlan['updates'][number]['patch'] = {}
    if (r.name !== existing.name) { changes.push({ field: 'Название', from: existing.name, to: r.name }); patch.name = r.name }
    if (r.price !== existing.price) { changes.push({ field: 'Цена', from: `${fmt(existing.price)} ₽`, to: `${fmt(r.price)} ₽` }); patch.price = r.price }
    if (r.category !== existing.category) {
      if (existing.added) { changes.push({ field: 'Категория', from: catTitle(existing.category), to: catTitle(r.category) }); patch.category = r.category; patch.sub = r.sub }
      else plan.notes.push({ line: r.line, message: `${r.article}: категория товара из основного каталога при импорте не меняется` })
    } else if (existing.added && r.sub && r.sub !== existing.sub) {
      changes.push({ field: 'Подкатегория', from: subTitle(existing.category, existing.sub), to: subTitle(r.category, r.sub) }); patch.sub = r.sub
    }

    const stockChanges: StockChange[] = []
    let blocked = ''
    for (const loc of ['store', 'warehouse'] as const) {
      const to = r.stock[loc]
      if (to === undefined) continue
      const cur = level(existing.id, loc)
      if (to === cur.onHand) continue
      if (to < cur.reserved) { blocked = `${loc === 'store' ? 'Магазин' : 'Склад'}: новый остаток ${to} меньше резерва ${cur.reserved}`; break }
      stockChanges.push({ productId: existing.id, label: `${existing.article} ${existing.name}`, locationId: loc, from: cur.onHand, to, line: r.line })
    }
    if (blocked) { plan.skipped.push({ line: r.line, reason: blocked }); continue }

    if (!changes.length && !stockChanges.length) { plan.unchanged++; continue }
    if (!opts.updateExisting) { plan.skipped.push({ line: r.line, reason: 'Товар уже есть, обновление выключено' }); continue }
    if (changes.length) plan.updates.push({ id: existing.id, line: r.line, label: `${existing.article} ${existing.name}`, added: existing.added, changes, patch })
    plan.stockChanges.push(...stockChanges)
  }
  return plan
}

export const planIsEmpty = (p: ImportPlan) => !p.creates.length && !p.updates.length && !p.stockChanges.length

/* ---------------- файлы для скачивания ---------------- */

/** Значение для CSV, безопасное при открытии в Excel: формулы нейтрализуются апострофом. */
export const csvValue = (v: string | number) => {
  let s = String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const toCsv = (rows: (string | number)[][]) => '\uFEFF' + rows.map((r) => r.map(csvValue).join(';')).join('\r\n') + '\r\n'

/** Пример файла: вымышленные товары, не данные AMAXI. */
export const SAMPLE_ROWS: (string | number)[][] = [
  ['Артикул', 'Название', 'Бренд', 'Категория', 'Подкатегория', 'Цена', 'Остаток в магазине', 'Остаток на складе'],
  ['IMP-FLT-OIL-10', 'Фильтр масляный (пример импорта)', 'Демобренд', 'Фильтры', 'Масляные', 560, 6, 20],
  ['IMP-BRK-PAD-21', 'Колодки тормозные передние (пример импорта)', 'Демобренд', 'Тормозная система', 'Колодки', 2340, 4, 10],
  ['IMP-WIP-500', 'Щётка стеклоочистителя 500 мм (пример импорта)', 'Демобренд', 'Щётки и обзор', 'Щётки стеклоочистителя', 640, 12, 0],
  ['IMP-OIL-5W30-4', 'Масло моторное 5W-30, 4 л (пример импорта)', 'Демобренд', 'Масла и жидкости', 'Моторные масла', 2990, 3, 15],
]
