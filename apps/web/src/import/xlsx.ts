/**
 * Минимальное чтение XLSX без сторонних библиотек.
 * XLSX - ZIP-архив с XML. Читаем только первый лист: значения ячеек и признак формулы.
 *
 * Безопасность:
 *  - формулы НЕ вычисляются: у ячейки с формулой берётся сохранённое значение и ставится пометка formula;
 *  - ограничены размер распакованных данных и число ячеек (защита от «zip-бомб»);
 *  - XML разбирается регулярными выражениями только для нужных тегов; внешние сущности и DTD не обрабатываются.
 * Распаковка - встроенный в браузер DecompressionStream('deflate-raw').
 */
import type { Cell, Row } from './table'
import { ImportError, LIMITS } from './table'

const MAX_UNZIPPED = 25 * 1024 * 1024 // суммарно распакованных данных

type Entry = { name: string; method: number; compSize: number; size: number; offset: number }

function readEntries(b: Uint8Array): Entry[] {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  let eocd = -1
  for (let i = b.length - 22; i >= Math.max(0, b.length - 22 - 65535); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break }
  if (eocd < 0) throw new ImportError('Не удалось прочитать файл Excel: он повреждён или это не .xlsx.')
  const count = v.getUint16(eocd + 10, true)
  let p = v.getUint32(eocd + 16, true)
  const dec = new TextDecoder()
  const out: Entry[] = []
  for (let k = 0; k < count; k++) {
    if (p + 46 > b.length || v.getUint32(p, true) !== 0x02014b50) throw new ImportError('Файл Excel повреждён.')
    const method = v.getUint16(p + 10, true), compSize = v.getUint32(p + 20, true), size = v.getUint32(p + 24, true)
    const nameLen = v.getUint16(p + 28, true), extraLen = v.getUint16(p + 30, true), commentLen = v.getUint16(p + 32, true)
    const offset = v.getUint32(p + 42, true)
    out.push({ name: dec.decode(b.subarray(p + 46, p + 46 + nameLen)), method, compSize, size, offset })
    p += 46 + nameLen + extraLen + commentLen
  }
  return out
}

async function inflate(data: Uint8Array, limit: number): Promise<Uint8Array> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const reader = stream.getReader()
  const parts: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > limit) { await reader.cancel(); throw new ImportError('Файл Excel слишком большой после распаковки.') }
    parts.push(value)
  }
  const out = new Uint8Array(total)
  let o = 0
  for (const part of parts) { out.set(part, o); o += part.byteLength }
  return out
}

async function readEntry(b: Uint8Array, e: Entry, budget: { left: number }): Promise<string> {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (v.getUint32(e.offset, true) !== 0x04034b50) throw new ImportError('Файл Excel повреждён.')
  const start = e.offset + 30 + v.getUint16(e.offset + 26, true) + v.getUint16(e.offset + 28, true)
  const raw = b.subarray(start, start + e.compSize)
  if (e.size > budget.left) throw new ImportError('Файл Excel слишком большой после распаковки.')
  let data: Uint8Array
  if (e.method === 0) data = raw
  else if (e.method === 8) data = await inflate(raw, budget.left)
  else throw new ImportError('Файл Excel сжат неподдерживаемым способом. Сохраните его заново.')
  budget.left -= data.byteLength
  return new TextDecoder().decode(data)
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
export const decodeXml = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] !== '#') return ENT[e.toLowerCase()] ?? ''
    const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
    return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''
  })

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1]
const textOf = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => decodeXml(m[1])).join('')

/** «AB12» → 27 (номер колонки с нуля). */
export function colIndex(ref: string): number {
  const letters = ref.match(/^[A-Z]+/)?.[0] ?? 'A'
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export async function readXlsx(bytes: Uint8Array): Promise<Row[]> {
  const entries = readEntries(bytes)
  const byName = new Map(entries.map((e) => [e.name.replace(/^\//, ''), e]))
  const budget = { left: MAX_UNZIPPED }
  const get = async (n: string) => { const e = byName.get(n); return e ? readEntry(bytes, e, budget) : null }

  // первый лист книги
  let sheetPath = 'xl/worksheets/sheet1.xml'
  const wb = await get('xl/workbook.xml')
  const rels = await get('xl/_rels/workbook.xml.rels')
  if (!wb) throw new ImportError('В файле нет книги Excel. Сохраните таблицу в формате .xlsx.')
  const firstSheet = wb.match(/<sheet\s[^>]*>/)?.[0]
  const rid = firstSheet && (attr(firstSheet, 'r:id') ?? attr(firstSheet, 'id'))
  if (rid && rels) {
    const rel = [...rels.matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((r) => attr(r, 'Id') === rid)
    const target = rel && attr(rel, 'Target')
    if (target) sheetPath = target.startsWith('/') ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')
  }
  const sheet = await get(sheetPath)
  if (!sheet) throw new ImportError('Не найден первый лист книги.')

  const ssXml = await get('xl/sharedStrings.xml')
  const shared = ssXml ? [...ssXml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : []

  const rows: Row[] = []
  let cells = 0
  let lastLine = 0
  for (const rm of sheet.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g)) {
    const body = rm[2] ?? ''
    const rowNum = Number(attr(`<row${rm[1] ?? ''}>`, 'r')) || lastLine + 1
    lastLine = rowNum
    const row: Cell[] = []
    for (const cm of body.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      if (++cells > (LIMITS.rows + 1) * LIMITS.cols) throw new ImportError('Слишком много ячеек в файле.')
      const head = `<c${cm[1]}>`
      const inner = cm[2] ?? ''
      const ref = attr(head, 'r')
      const idx = ref ? colIndex(ref) : row.length
      if (idx >= LIMITS.cols) continue
      const type = attr(head, 't')
      const formula = /<f[\s>]/.test(inner) || /<f\/>/.test(inner)
      const v = inner.match(/<v>([\s\S]*?)<\/v>/)?.[1]
      let text = ''
      if (type === 's') text = shared[Number(v)] ?? ''
      else if (type === 'inlineStr') text = textOf(inner)
      else if (type === 'b') text = v === '1' ? 'TRUE' : 'FALSE'
      else if (v !== undefined) text = decodeXml(v)
      while (row.length < idx) row.push({ text: '' })
      row[idx] = formula ? { text, formula: true } : { text }
    }
    if (!row.some((c) => c && c.text.trim() !== '')) continue
    rows.push({ line: rowNum, cells: row })
    if (rows.length > LIMITS.rows + 1) throw new ImportError(`В файле больше ${LIMITS.rows} строк. Разделите его на части.`)
  }
  return rows
}
