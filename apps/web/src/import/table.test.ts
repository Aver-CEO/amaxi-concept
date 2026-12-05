import { describe, expect, it } from 'vitest'
import { decodeText, parseCsv, readTable, LIMITS } from './table'
import { colIndex, decodeXml } from './xlsx'

const texts = (rows: ReturnType<typeof parseCsv>) => rows.map((r) => r.cells.map((c) => c.text))

describe('CSV', () => {
  it('определяет разделитель и разбирает кавычки', () => {
    expect(texts(parseCsv('a;b;c\n1;"x;y";"он сказал ""да"""\n'))).toEqual([['a', 'b', 'c'], ['1', 'x;y', 'он сказал "да"']])
    expect(texts(parseCsv('a,b\r\n1,2'))).toEqual([['a', 'b'], ['1', '2']])
    expect(texts(parseCsv('a\tb\n1\t2'))).toEqual([['a', 'b'], ['1', '2']])
  })
  it('перенос строки внутри кавычек, BOM, пустые строки пропускаются, номера строк сохраняются', () => {
    const rows = parseCsv('\uFEFFa;b\n\n"много\nстрок";2\n;\n3;4')
    expect(texts(rows)).toEqual([['a', 'b'], ['много\nстрок', '2'], ['3', '4']])
    expect(rows.map((r) => r.line)).toEqual([1, 3, 5])
  })
  it('Windows-1251 (Excel в русской Windows) распознаётся', () => {
    const cp1251 = new Uint8Array([0xc0, 0xf0, 0xf2, 0xe8, 0xea, 0xf3, 0xeb]) // «Артикул»
    expect(decodeText(cp1251)).toBe('Артикул')
    expect(decodeText(new TextEncoder().encode('Артикул'))).toBe('Артикул')
  })
  it('ограничения: размер, строки, формат', async () => {
    await expect(readTable('a.csv', new Uint8Array(LIMITS.fileBytes + 1))).rejects.toThrow(/больше/)
    const many = 'a;b\n' + Array.from({ length: LIMITS.rows + 5 }, (_, i) => `${i};x`).join('\n')
    await expect(readTable('a.csv', new TextEncoder().encode(many))).rejects.toThrow(/больше 2000 строк/)
    await expect(readTable('a.xls', new TextEncoder().encode('x'))).rejects.toThrow(/\.xls не поддерживается/)
    await expect(readTable('a.pdf', new TextEncoder().encode('x'))).rejects.toThrow(/\.csv и \.xlsx/)
    await expect(readTable('a.csv', new TextEncoder().encode('\n\n'))).rejects.toThrow(/пустой/)
    await expect(readTable('a.xlsx', new TextEncoder().encode('не zip'))).rejects.toThrow(/не является книгой/)
  })
})

/* ---- минимальный ZIP для тестов XLSX ---- */
async function deflateRaw(data: Uint8Array) {
  const s = new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(s).arrayBuffer())
}
async function zip(files: Record<string, string>, compress = true): Promise<Uint8Array> {
  const enc = new TextEncoder()
  const locals: Uint8Array[] = [], centrals: Uint8Array[] = []
  let offset = 0
  for (const [name, content] of Object.entries(files)) {
    const raw = enc.encode(content), data = compress ? await deflateRaw(raw) : raw, nameB = enc.encode(name)
    const lh = new Uint8Array(30 + nameB.length); const lv = new DataView(lh.buffer)
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(8, compress ? 8 : 0, true); lv.setUint32(18, data.length, true); lv.setUint32(22, raw.length, true); lv.setUint16(26, nameB.length, true); lh.set(nameB, 30)
    const ch = new Uint8Array(46 + nameB.length); const cv = new DataView(ch.buffer)
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, compress ? 8 : 0, true); cv.setUint32(20, data.length, true); cv.setUint32(24, raw.length, true); cv.setUint16(28, nameB.length, true); cv.setUint32(42, offset, true); ch.set(nameB, 46)
    locals.push(lh, data); centrals.push(ch); offset += lh.length + data.length
  }
  const cdSize = centrals.reduce((n, c) => n + c.length, 0)
  const end = new Uint8Array(22); const ev = new DataView(end.buffer)
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, centrals.length, true); ev.setUint16(10, centrals.length, true); ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true)
  const all = [...locals, ...centrals, end]; const out = new Uint8Array(all.reduce((n, a) => n + a.length, 0)); let o = 0
  for (const a of all) { out.set(a, o); o += a.length }
  return out
}
const BOOK = {
  'xl/workbook.xml': '<workbook><sheets><sheet name="Товары" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Type="ws" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/sharedStrings.xml': '<sst><si><t>Артикул</t></si><si><t>Цена</t></si><si><r><t>Фильтр </t></r><r><t>&quot;масляный&quot; &amp; ко</t></r></si></sst>',
  'xl/worksheets/sheet1.xml': `<worksheet><sheetData>
    <row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>
    <row r="3"><c r="A3" t="inlineStr"><is><t>IMP-1</t></is></c><c r="B3" t="s"><v>2</v></c><c r="C3"><v>1290</v></c></row>
    <row r="4"><c r="A4" t="str"><f>CONCAT("A","B")</f><v>AB</v></c><c r="C4"><f>1+1</f><v>2</v></c></row>
  </sheetData></worksheet>`,
}

describe('XLSX', () => {
  for (const compress of [true, false]) {
    it(`читает первый лист (${compress ? 'со сжатием' : 'без сжатия'}): общие строки, встроенный текст, пропуски, номера строк`, async () => {
      const t = await readTable('книга.xlsx', await zip(BOOK, compress))
      expect(t.rows.map((r) => r.line)).toEqual([1, 3, 4])
      expect(t.rows[0].cells.map((c) => c.text)).toEqual(['Артикул', '', 'Цена'])
      expect(t.rows[1].cells.map((c) => c.text)).toEqual(['IMP-1', 'Фильтр "масляный" & ко', '1290'])
    })
  }
  it('формулы не вычисляются, а помечаются', async () => {
    const t = await readTable('книга.xlsx', await zip(BOOK))
    expect(t.rows[2].cells[0]).toEqual({ text: 'AB', formula: true })
    expect(t.rows[2].cells[2]).toEqual({ text: '2', formula: true })
  })
  it('повреждённый архив - понятная ошибка', async () => {
    const bad = (await zip(BOOK)).slice(0, 200)
    await expect(readTable('x.xlsx', bad)).rejects.toThrow(/повреждён|не \.xlsx/)
  })
  it('без книги - ошибка', async () => {
    await expect(readTable('x.xlsx', await zip({ 'a.txt': 'x' }))).rejects.toThrow(/нет книги/)
  })
  it('вспомогательные функции', () => {
    expect(colIndex('A1')).toBe(0); expect(colIndex('Z9')).toBe(25); expect(colIndex('AB12')).toBe(27)
    expect(decodeXml('&lt;a&gt; &#1040; &#x41;')).toBe('<a> А A')
  })
})
