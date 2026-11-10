import { useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Download, FileSpreadsheet, Info, Loader2, Upload } from 'lucide-react'
import { CATALOG_CATEGORIES } from '../data/products'
import { getProducts, inventoryStore, isImported, useInventory, type ImportResult } from '../lib/store'
import { Link } from '../lib/route'
import { LIMITS, readTable, ImportError, type Table } from '../import/table'
import {
  FIELDS, SAMPLE_ROWS, buildPlan, guessMapping, mappingProblems, planIsEmpty, toCsv, validateRows,
  type CatalogItem, type FieldKey, type ImportOptions, type Mapping,
} from '../import/plan'
import { PageHead, btnGhost, btnPrimary, field, panel } from './adminUi'

const STEPS = ['Загрузить', 'Сопоставить', 'Проверить', 'Подтвердить', 'Результат'] as const
const colName = (i: number) => { let s = '', n = i + 1; while (n) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26) } return s }
const fmt = (n: number) => n.toLocaleString('ru-RU')
const MAX_SHOWN = 200

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function Stepper({ step }: { step: number }) {
  return (
    <ol className="mb-5 flex flex-wrap gap-x-2 gap-y-2 text-sm" aria-label="Шаги импорта">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2" aria-current={i === step ? 'step' : undefined}>
          {i > 0 && <span className={`h-px w-4 sm:w-8 ${i <= step ? 'bg-ink-950' : 'bg-paper-200'}`} aria-hidden />}
          <span className={`grid size-6 place-items-center rounded-full text-xs font-bold ${i === step ? 'bg-amaxi-400 text-ink-950' : i < step ? 'bg-ink-950 text-white' : 'bg-paper-200 text-ink-600'}`}>{i + 1}</span>
          <span className={i === step ? 'font-bold' : i < step ? 'font-semibold' : 'text-ink-600'}>{s}</span>
        </li>
      ))}
    </ol>
  )
}

function Stat({ label, value, tone }: { label: string; value: number; tone?: 'bad' | 'good' | 'warn' }) {
  const color = tone === 'bad' ? 'text-red-700' : tone === 'good' ? 'text-emerald-700' : tone === 'warn' ? 'text-amber-700' : ''
  return (
    <div className={`${panel} p-3`}>
      <p className="text-xs text-ink-600">{label}</p>
      <p className={`num mt-1 text-2xl font-bold ${color}`}>{fmt(value)}</p>
    </div>
  )
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className={`${panel} overflow-hidden`}>
      <h3 className="flex items-center justify-between border-b border-paper-200 bg-paper-50 px-4 py-2.5 text-sm font-bold">{title}<span className="num text-xs font-semibold text-ink-600">{fmt(count)}</span></h3>
      <div className="overflow-x-auto">{children}</div>
    </section>
  )
}

export default function ImportAdmin() {
  const inv = useInventory()
  const [step, setStep] = useState(0)
  const [table, setTable] = useState<Table | null>(null)
  const [fileInfo, setFileInfo] = useState<{ name: string; size: number } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [drag, setDrag] = useState(false)
  const [hasHeader, setHasHeader] = useState(true)
  const [mapping, setMapping] = useState<Mapping | null>(null)
  const [opts, setOpts] = useState<ImportOptions & { skipInvalid: boolean }>({ addNew: true, updateExisting: true, skipInvalid: false })
  const [result, setResult] = useState<ImportResult | null>(null)
  const [applying, setApplying] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const width = table?.rows[0]?.cells.length ?? 0
  const header = useMemo(() => (table && hasHeader ? table.rows[0].cells.map((c, i) => c.text.trim() || `Колонка ${colName(i)}`) : Array.from({ length: width }, (_, i) => `Колонка ${colName(i)}`)), [table, hasHeader, width])
  const dataRows = useMemo(() => (table ? (hasHeader ? table.rows.slice(1) : table.rows) : []), [table, hasHeader])
  const problems = mapping ? mappingProblems(mapping) : []
  const checked = useMemo(() => (mapping && !problems.length ? validateRows(dataRows, mapping, CATALOG_CATEGORIES) : null), [dataRows, mapping, problems.length])
  const catalog: CatalogItem[] = useMemo(
    () => getProducts().map((p) => ({ id: p.id, article: p.article, name: p.name, brand: p.brand, category: p.category, sub: p.sub, price: p.price, added: isImported(p.id) })),
    // inv: каталог и остатки меняются после применения импорта
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inv],
  )
  const plan = useMemo(() => (checked ? buildPlan(checked.valid, catalog, inv.stock, CATALOG_CATEGORIES, opts) : null), [checked, catalog, inv.stock, opts])
  const errorLines = checked ? new Set(checked.issues.map((i) => i.line)).size : 0
  const blockedByErrors = errorLines > 0 && !opts.skipInvalid
  const catTitle = (slug: string) => CATALOG_CATEGORIES.find((c) => c.slug === slug)?.title ?? slug

  const reset = () => { setStep(0); setTable(null); setFileInfo(null); setMapping(null); setResult(null); setError(''); setHasHeader(true); setOpts({ addNew: true, updateExisting: true, skipInvalid: false }) }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setError(''); setLoading(true)
    try {
      if (file.size > LIMITS.fileBytes) throw new ImportError(`Файл больше ${LIMITS.fileBytes / 1024 / 1024} МБ. Уменьшите его или разделите на части.`)
      const t = await readTable(file.name, new Uint8Array(await file.arrayBuffer()))
      if (t.rows.length < 2) throw new ImportError('В файле нет строк с товарами — только одна строка.')
      setTable(t); setFileInfo({ name: file.name, size: file.size })
      setHasHeader(true)
      setMapping(guessMapping(t.rows[0].cells.map((c) => c.text)))
      setStep(1)
    } catch (e) {
      setError(e instanceof ImportError ? e.message : 'Не удалось прочитать файл. Проверьте, что это таблица .csv или .xlsx.')
    } finally {
      setLoading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); void onFile(e.dataTransfer.files[0]) }

  const apply = () => {
    if (!plan || !fileInfo || applying) return
    setApplying(true)
    const r = inventoryStore.applyImport(plan, fileInfo.name)
    setResult(r); setApplying(false); setStep(4)
  }

  const setField = (k: FieldKey, v: string) => setMapping((m) => (m ? { ...m, [k]: v === '' ? null : Number(v) } : m))

  return (
    <>
      <PageHead title="Импорт товаров" sub="Загрузка каталога из CSV или Excel: новые товары, цены и остатки. Файл обрабатывается только в этом браузере." />
      <Stepper step={step} />

      {/* 1. Загрузить */}
      {step === 0 && (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <label onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
              className={`flex min-h-56 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition-colors ${drag ? 'border-ink-950 bg-amaxi-50' : 'border-paper-200 bg-paper-0 hover:border-ink-400'}`}>
              {loading ? <Loader2 size={32} className="animate-spin" /> : <Upload size={32} />}
              <span className="text-base font-bold">{loading ? 'Читаем файл…' : 'Перетащите файл сюда или выберите на компьютере'}</span>
              <span className="text-sm text-ink-600">CSV или Excel (.xlsx), до {LIMITS.fileBytes / 1024 / 1024} МБ и {fmt(LIMITS.rows)} строк</span>
              <span className={`${btnPrimary} mt-1`}><FileSpreadsheet size={16} /> Выбрать файл</span>
              <input ref={inputRef} type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only"
                onChange={(e) => void onFile(e.target.files?.[0])} data-testid="import-file" disabled={loading} />
            </label>
            {error && <p role="alert" className="mt-3 flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"><AlertTriangle size={17} className="mt-0.5 shrink-0" /> {error}</p>}
          </div>
          <aside className={`${panel} space-y-3 p-4 text-sm`}>
            <p className="font-bold">Как подготовить файл</p>
            <ul className="list-disc space-y-1.5 pl-5 text-ink-600">
              <li>Первая строка — названия колонок.</li>
              <li>Обязательно: артикул, название, бренд, категория, цена.</li>
              <li>Товар узнаётся по паре «артикул + бренд». Если такой уже есть — он обновится.</li>
              <li>Пустая ячейка остатка — остаток не меняется.</li>
              <li>Формулы не поддерживаются: вставьте значения.</li>
            </ul>
            <button type="button" onClick={() => download('amaxi-import-primer.csv', toCsv(SAMPLE_ROWS))} className={`${btnGhost} w-full`} data-testid="import-sample">
              <Download size={15} /> Скачать пример CSV
            </button>
            <p className="flex gap-2 text-xs text-ink-600"><Info size={14} className="mt-0.5 shrink-0" /> Файл никуда не отправляется. Демо: данные сохраняются только в этом браузере.</p>
          </aside>
        </div>
      )}

      {/* 2. Сопоставить */}
      {step === 1 && table && mapping && (
        <div className="space-y-4">
          <div className={`${panel} flex flex-wrap items-center justify-between gap-3 p-3 text-sm`}>
            <span className="flex items-center gap-2"><FileSpreadsheet size={17} /> <b>{fileInfo?.name}</b> <span className="text-ink-600">— строк: {fmt(dataRows.length)}, колонок: {width}</span></span>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={hasHeader} onChange={(e) => { setHasHeader(e.target.checked); if (e.target.checked) setMapping(guessMapping(table.rows[0].cells.map((c) => c.text))) }} className="size-4 accent-ink-950" />
              Первая строка — заголовки
            </label>
          </div>

          <div className={`${panel} p-4`}>
            <h2 className="text-base font-bold">Какая колонка файла за что отвечает</h2>
            <p className="mt-1 text-sm text-ink-600">Колонки подобраны по названиям. Проверьте и исправьте, если нужно.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {FIELDS.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`map-${f.key}`} className="mb-1 block text-sm font-semibold">{f.label}{f.required && <span className="text-red-600"> *</span>}</label>
                  <select id={`map-${f.key}`} value={mapping[f.key] ?? ''} onChange={(e) => setField(f.key, e.target.value)} className={field} data-testid={`map-${f.key}`}>
                    <option value="">{f.required ? '— выберите колонку —' : '— не загружать —'}</option>
                    {header.map((h, i) => <option key={i} value={i}>{colName(i)}: {h.slice(0, 40)}</option>)}
                  </select>
                  <p className="mt-1 text-xs text-ink-600">{f.hint}</p>
                </div>
              ))}
            </div>
            {problems.length > 0 && (
              <ul role="alert" className="mt-4 space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
            )}
          </div>

          <Section title="Первые строки файла" count={dataRows.length}>
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-paper-50 text-left text-xs text-ink-600">
                <tr>
                  <th className="px-3 py-2">Строка</th>
                  {header.map((h, i) => {
                    const f = FIELDS.find((x) => mapping[x.key] === i)
                    return <th key={i} className="px-3 py-2"><span className="block">{colName(i)}: {h}</span>{f ? <span className="font-bold text-ink-950">→ {f.label}</span> : <span className="text-ink-400">не загружается</span>}</th>
                  })}
                </tr>
              </thead>
              <tbody>
                {dataRows.slice(0, 5).map((r) => (
                  <tr key={r.line} className="border-t border-paper-200">
                    <td className="num px-3 py-2 text-ink-600">{r.line}</td>
                    {r.cells.map((c, i) => <td key={i} className="max-w-[220px] truncate px-3 py-2">{c.formula ? <span className="text-amber-700">формула</span> : c.text}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>

          <div className="flex justify-between gap-3">
            <button type="button" onClick={reset} className={btnGhost}><ArrowLeft size={15} /> Другой файл</button>
            <button type="button" onClick={() => setStep(2)} disabled={problems.length > 0} className={btnPrimary} data-testid="import-next-map">Проверить данные <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {/* 3. Проверить */}
      {step === 2 && checked && plan && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" data-testid="import-stats">
            <Stat label="Строк с товарами" value={dataRows.length} />
            <Stat label="Без ошибок" value={checked.valid.length} tone="good" />
            <Stat label="С ошибками" value={errorLines} tone={errorLines ? 'bad' : undefined} />
            <Stat label="Новых товаров" value={plan.creates.length} />
            <Stat label="Изменится" value={new Set([...plan.updates.map((u) => u.id), ...plan.stockChanges.filter((s) => !plan.creates.some((c) => c.id === s.productId)).map((s) => s.productId)]).size} />
            <Stat label="Без изменений" value={plan.unchanged} />
          </div>

          <div className={`${panel} space-y-2.5 p-4 text-sm`}>
            <p className="font-bold">Что делать с данными</p>
            <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" checked={opts.addNew} onChange={(e) => setOpts({ ...opts, addNew: e.target.checked })} className="size-4 accent-ink-950" data-testid="opt-add" /> Добавлять новые товары</label>
            <label className="flex cursor-pointer items-center gap-2.5"><input type="checkbox" checked={opts.updateExisting} onChange={(e) => setOpts({ ...opts, updateExisting: e.target.checked })} className="size-4 accent-ink-950" data-testid="opt-update" /> Обновлять существующие товары: цену, название, остатки</label>
            {errorLines > 0 && (
              <label className="flex cursor-pointer items-center gap-2.5 font-semibold"><input type="checkbox" checked={opts.skipInvalid} onChange={(e) => setOpts({ ...opts, skipInvalid: e.target.checked })} className="size-4 accent-ink-950" data-testid="opt-skip" /> Пропустить строки с ошибками ({errorLines}) и загрузить остальные</label>
            )}
          </div>

          {checked.issues.length > 0 && (
            <Section title="Ошибки по строкам" count={checked.issues.length}>
              <table className="w-full min-w-[640px] text-sm" data-testid="import-issues">
                <thead className="bg-paper-50 text-left text-xs text-ink-600"><tr><th className="px-3 py-2">Строка</th><th className="px-3 py-2">Поле</th><th className="px-3 py-2">Что не так</th><th className="px-3 py-2">Значение</th></tr></thead>
                <tbody>
                  {checked.issues.slice(0, MAX_SHOWN).map((i, k) => (
                    <tr key={k} className="border-t border-paper-200">
                      <td className="num px-3 py-2 font-semibold">{i.line}</td><td className="px-3 py-2">{i.field}</td>
                      <td className="px-3 py-2 text-red-700">{i.message}</td><td className="max-w-[220px] truncate px-3 py-2 font-mono text-xs">{i.value || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-paper-200 p-3 text-xs text-ink-600">
                <span>{checked.issues.length > MAX_SHOWN ? `Показаны первые ${MAX_SHOWN}.` : 'Исправьте файл и загрузите его снова или пропустите эти строки.'}</span>
                <button type="button" className={btnGhost} onClick={() => download('amaxi-import-oshibki.csv', toCsv([['Строка', 'Поле', 'Ошибка', 'Значение'], ...checked.issues.map((i) => [i.line, i.field, i.message, i.value])]))}><Download size={14} /> Скачать список ошибок</button>
              </div>
            </Section>
          )}

          {plan.skipped.length > 0 && (
            <Section title="Будут пропущены" count={plan.skipped.length}>
              <ul className="divide-y divide-paper-200 text-sm">{plan.skipped.slice(0, MAX_SHOWN).map((s) => <li key={s.line} className="flex gap-3 px-4 py-2"><span className="num w-14 shrink-0 font-semibold">стр. {s.line}</span>{s.reason}</li>)}</ul>
            </Section>
          )}

          {blockedByErrors && <p role="alert" className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm"><AlertTriangle size={17} className="mt-0.5 shrink-0 text-amber-700" /> В файле есть ошибки. Исправьте их или отметьте «Пропустить строки с ошибками».</p>}
          {!blockedByErrors && planIsEmpty(plan) && <p className="flex gap-2 rounded-lg border border-paper-200 bg-paper-0 p-3 text-sm"><Info size={17} className="mt-0.5 shrink-0" /> Изменений нет: каталог уже совпадает с файлом.</p>}

          <div className="flex justify-between gap-3">
            <button type="button" onClick={() => setStep(1)} className={btnGhost}><ArrowLeft size={15} /> К сопоставлению</button>
            <button type="button" onClick={() => setStep(3)} disabled={blockedByErrors || planIsEmpty(plan)} className={btnPrimary} data-testid="import-next-check">Посмотреть изменения <ArrowRight size={15} /></button>
          </div>
        </div>
      )}

      {/* 4. Подтвердить */}
      {step === 3 && plan && (
        <div className="space-y-4">
          <div className="rounded-xl border border-amaxi-400 bg-amaxi-50 p-4 text-sm" data-testid="import-summary">
            <p className="font-bold">Проверьте изменения перед применением</p>
            <p className="mt-1">
              Будет добавлено товаров: <b className="num">{plan.creates.length}</b>, изменено карточек: <b className="num">{plan.updates.length}</b>, корректировок остатков: <b className="num">{plan.stockChanges.length}</b>.
              {errorLines > 0 && <> Строки с ошибками ({errorLines}) будут пропущены.</>}
            </p>
            <p className="mt-1 text-ink-600">Остатки меняются корректировками и записываются в историю операций. Если что-то не пройдёт проверку, не изменится ничего.</p>
          </div>

          {plan.creates.length > 0 && (
            <Section title="Новые товары" count={plan.creates.length}>
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-paper-50 text-left text-xs text-ink-600"><tr><th className="px-3 py-2">Стр.</th><th className="px-3 py-2">Артикул</th><th className="px-3 py-2">Название</th><th className="px-3 py-2">Бренд</th><th className="px-3 py-2">Категория</th><th className="px-3 py-2 text-right">Цена</th><th className="px-3 py-2 text-right">Магазин</th><th className="px-3 py-2 text-right">Склад</th></tr></thead>
                <tbody>{plan.creates.slice(0, MAX_SHOWN).map((c) => (
                  <tr key={c.id} className="border-t border-paper-200"><td className="num px-3 py-2 text-ink-600">{c.line}</td><td className="px-3 py-2 font-mono text-xs">{c.article}</td><td className="px-3 py-2">{c.name}</td><td className="px-3 py-2">{c.brand}</td><td className="px-3 py-2">{catTitle(c.category)}</td><td className="num px-3 py-2 text-right">{fmt(c.price)} ₽</td><td className="num px-3 py-2 text-right">{c.stock.store ?? 0}</td><td className="num px-3 py-2 text-right">{c.stock.warehouse ?? 0}</td></tr>
                ))}</tbody>
              </table>
            </Section>
          )}

          {plan.updates.length > 0 && (
            <Section title="Изменения карточек" count={plan.updates.length}>
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-paper-50 text-left text-xs text-ink-600"><tr><th className="px-3 py-2">Стр.</th><th className="px-3 py-2">Товар</th><th className="px-3 py-2">Поле</th><th className="px-3 py-2">Было</th><th className="px-3 py-2">Станет</th></tr></thead>
                <tbody>{plan.updates.slice(0, MAX_SHOWN).flatMap((u) => u.changes.map((ch, k) => (
                  <tr key={`${u.id}-${k}`} className="border-t border-paper-200"><td className="num px-3 py-2 text-ink-600">{u.line}</td><td className="px-3 py-2">{u.label}</td><td className="px-3 py-2">{ch.field}</td><td className="px-3 py-2 text-ink-600 line-through decoration-ink-400">{ch.from}</td><td className="px-3 py-2 font-semibold">{ch.to}</td></tr>
                )))}</tbody>
              </table>
            </Section>
          )}

          {plan.stockChanges.length > 0 && (
            <Section title="Остатки (корректировки)" count={plan.stockChanges.length}>
              <table className="w-full min-w-[600px] text-sm" data-testid="import-stock-changes">
                <thead className="bg-paper-50 text-left text-xs text-ink-600"><tr><th className="px-3 py-2">Стр.</th><th className="px-3 py-2">Товар</th><th className="px-3 py-2">Место</th><th className="px-3 py-2 text-right">Было</th><th className="px-3 py-2 text-right">Станет</th></tr></thead>
                <tbody>{plan.stockChanges.slice(0, MAX_SHOWN).map((s, k) => (
                  <tr key={k} className="border-t border-paper-200"><td className="num px-3 py-2 text-ink-600">{s.line}</td><td className="px-3 py-2">{s.label}</td><td className="px-3 py-2">{s.locationId === 'store' ? 'Магазин' : 'Склад'}</td><td className="num px-3 py-2 text-right text-ink-600">{s.from}</td><td className="num px-3 py-2 text-right font-semibold">{s.to}</td></tr>
                ))}</tbody>
              </table>
            </Section>
          )}

          {plan.notes.length > 0 && <ul className="space-y-1 text-xs text-ink-600">{plan.notes.map((n) => <li key={n.line} className="flex gap-1.5"><Info size={13} className="mt-0.5 shrink-0" /> Строка {n.line}: {n.message}</li>)}</ul>}

          <div className="flex justify-between gap-3">
            <button type="button" onClick={() => setStep(2)} className={btnGhost}><ArrowLeft size={15} /> Назад</button>
            <button type="button" onClick={apply} disabled={applying} className={`${btnPrimary} h-11 px-6`} data-testid="import-apply">
              {applying ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Применить импорт
            </button>
          </div>
        </div>
      )}

      {/* 5. Результат */}
      {step === 4 && result && (
        <div className={`${panel} p-6 text-center`} data-testid="import-result">
          {result.ok ? (
            <>
              <CheckCircle2 size={40} className="mx-auto text-emerald-700" />
              <p className="mt-3 text-lg font-bold">Импорт выполнен</p>
              <p className="mt-1 text-sm text-ink-600">Добавлено товаров: <b className="num">{result.created}</b>. Изменено карточек: <b className="num">{result.updated}</b>. Корректировок остатков: <b className="num">{result.adjustments}</b>.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Link href="/catalog" className={btnGhost}>Открыть каталог</Link>
                <Link href="/admin/products" className={btnGhost}>Товары</Link>
                <Link href="/admin/history" className={btnGhost}>История операций</Link>
                <button type="button" onClick={reset} className={btnPrimary}>Загрузить другой файл</button>
              </div>
            </>
          ) : (
            <>
              <AlertTriangle size={40} className="mx-auto text-red-700" />
              <p className="mt-3 text-lg font-bold">Импорт не применён</p>
              <p className="mt-1 text-sm text-red-800">{result.error}</p>
              <p className="mt-1 text-sm text-ink-600">Каталог и остатки не изменились.</p>
              <button type="button" onClick={() => setStep(2)} className={`${btnGhost} mt-5`}><ArrowLeft size={15} /> Вернуться к проверке</button>
            </>
          )}
        </div>
      )}
    </>
  )
}
