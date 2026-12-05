/**
 * Чтение таблиц для импорта: CSV и XLSX → единая таблица ячеек.
 * Файл обрабатывается только в браузере: никуда не отправляется, ничего не исполняется.
 */
import { readXlsx } from './xlsx'

export type Cell = { text: string; formula?: boolean }
/** Строка таблицы с её номером в исходном файле (как в Excel: заголовок - строка 1). */
export type Row = { line: number; cells: Cell[] }
export type Table = { rows: Row[]; source: string }

export const LIMITS = {
  fileBytes: 2 * 1024 * 1024, // 2 МБ
  rows: 2000, // строк данных (без заголовка)
  cols: 50,
  cellChars: 500,
}

export class ImportError extends Error {}

const csvCell = (text: string): Cell => ({ text })

/** CSV по RFC 4180: кавычки, экранированные кавычки, переносы внутри кавычек. Разделитель определяется по первой строке. */
export function parseCsv(input: string): Row[] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.slice(0, text.search(/\r?\n|$/))
  const count = (ch: string) => { let n = 0, q = false; for (const c of firstLine) { if (c === '"') q = !q; else if (!q && c === ch) n++ } return n }
  const delim = [';', ',', '\t'].map((d) => [d, count(d)] as const).sort((a, b) => b[1] - a[1])[0]
  const sep = delim[1] > 0 ? delim[0] : ';'

  const rows: Row[] = []
  let row: Cell[] = []
  let line = 0
  let cur = ''
  let quoted = false
  let i = 0
  const pushCell = () => { row.push(csvCell(cur)); cur = '' }
  const pushRow = () => {
    pushCell()
    line++
    if (row.some((c) => c.text.trim() !== '')) rows.push({ line, cells: row })
    row = []
    if (rows.length > LIMITS.rows + 1) throw new ImportError(`В файле больше ${LIMITS.rows} строк. Разделите его на части.`)
  }
  while (i < text.length) {
    const c = text[i]
    if (quoted) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i += 2; continue } quoted = false; i++; continue }
      cur += c; i++; continue
    }
    if (c === '"' && cur === '') { quoted = true; i++; continue }
    if (c === sep) { pushCell(); i++; continue }
    if (c === '\r' && text[i + 1] === '\n') { pushRow(); i += 2; continue }
    if (c === '\n' || c === '\r') { pushRow(); i++; continue }
    cur += c; i++
  }
  if (cur !== '' || row.length) pushRow()
  return rows
}

/** Байты CSV → текст: UTF-8, при ошибке декодирования - Windows-1251 (так сохраняет Excel в русской Windows). */
export function decodeText(bytes: Uint8Array): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder('windows-1251').decode(bytes) }
}

function checkShape(rows: Row[]): Row[] {
  if (!rows.length) throw new ImportError('Файл пустой: не найдено ни одной строки с данными.')
  if (rows.length > LIMITS.rows + 1) throw new ImportError(`В файле больше ${LIMITS.rows} строк. Разделите его на части.`)
  const width = Math.max(...rows.map((r) => r.cells.length))
  if (width > LIMITS.cols) throw new ImportError(`Слишком много колонок (${width}). Оставьте не больше ${LIMITS.cols}.`)
  // выравниваем строки по ширине, чтобы колонки сопоставлялись одинаково
  return rows.map((r) => (r.cells.length < width ? { ...r, cells: [...r.cells, ...Array.from({ length: width - r.cells.length }, () => ({ text: '' }))] } : r))
}

export async function readTable(name: string, bytes: Uint8Array): Promise<Table> {
  if (bytes.byteLength > LIMITS.fileBytes) throw new ImportError(`Файл больше ${LIMITS.fileBytes / 1024 / 1024} МБ. Уменьшите его или разделите на части.`)
  const lower = name.toLowerCase()
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  if (lower.endsWith('.xlsx') || isZip) {
    if (!isZip) throw new ImportError('Файл назван .xlsx, но не является книгой Excel. Сохраните его заново в формате .xlsx.')
    return { rows: checkShape(await readXlsx(bytes)), source: name }
  }
  if (lower.endsWith('.xls')) throw new ImportError('Старый формат .xls не поддерживается. Сохраните файл в Excel как .xlsx или .csv.')
  if (!lower.endsWith('.csv') && !lower.endsWith('.txt')) throw new ImportError('Поддерживаются файлы .csv и .xlsx.')
  if (bytes.includes(0)) throw new ImportError('Файл не похож на текстовый CSV.')
  return { rows: checkShape(parseCsv(decodeText(bytes))), source: name }
}
