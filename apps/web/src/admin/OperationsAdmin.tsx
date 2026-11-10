import { useMemo, useState, type FormEvent } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { availableOf, LOCATIONS, type LocationId } from '@amaxi/domain'
import { applyOperation, levelOf, parseQuantity, type Operation, type OperationType } from '@amaxi/domain'

/** Операции этой формы — с количеством (корректировка остатка выполняется импортом). */
type QuantityOperation = Exclude<Operation, { type: 'adjustment' }>
import { getProducts, inventoryStore, useInventory } from '../lib/store'
import { matchesQuery } from '../lib/catalog'
import { useSearch } from '../lib/route'
import { PageHead, TypeBadge, btnPrimary, field, fmtDateTime, panel, placeLabel } from './adminUi'

const TABS: { id: OperationType; label: string }[] = [
  { id: 'receipt', label: 'Поступление' }, { id: 'writeoff', label: 'Списание' }, { id: 'transfer', label: 'Перемещение' },
  { id: 'reservation', label: 'Резерв' }, { id: 'reservation_release', label: 'Снятие резерва' },
]
const REASONS = ['Повреждение', 'Брак', 'Утеря', 'Недостача по инвентаризации', 'Истёк срок годности', 'Другое']

export default function OperationsAdmin() {
  const inv = useInventory()
  const sp = new URLSearchParams(useSearch())
  const [type, setType] = useState<OperationType>(TABS.some((t) => t.id === sp.get('type')) ? (sp.get('type') as OperationType) : 'receipt')
  const [productId, setProductId] = useState(sp.get('product') && getProducts().some((p) => p.id === sp.get('product')) ? sp.get('product')! : getProducts()[0].id)
  const [filter, setFilter] = useState('')
  const [loc, setLoc] = useState<LocationId>('warehouse')
  const [from, setFrom] = useState<LocationId>('warehouse')
  const [to, setTo] = useState<LocationId>('store')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState(REASONS[0])
  const [comment, setComment] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState<string | null>(null)

  const products = getProducts()
  const product = products.find((p) => p.id === productId)!
  const options = useMemo(() => products.filter((p) => p.id === productId || matchesQuery(p, filter)), [products, filter, productId])

  /** Поиск сразу выбирает первый подходящий товар: иначе операция ушла бы на ранее выбранный, не найденный товар. */
  const onFilter = (v: string) => {
    setFilter(v)
    if (!v.trim()) return
    const current = products.find((p) => p.id === productId)
    if (current && matchesQuery(current, v)) return
    const first = products.find((p) => matchesQuery(p, v))
    if (first) { setProductId(first.id); setError(''); setDone(null) }
  }

  const op = (): QuantityOperation => {
    const base = { productId, quantity: Number(qty), comment }
    if (type === 'transfer') return { ...base, type, from, to }
    if (type === 'writeoff') return { ...base, type, locationId: loc, reason }
    return { ...base, type, locationId: loc }
  }

  // Предварительный расчёт (без записи): показывает результат и ошибку до отправки.
  const preview = useMemo(() => {
    if (qty.trim() === '') return null
    const q = parseQuantity(qty)
    if (!q.ok) return { error: q.error }
    const base = { productId, quantity: q.value, comment: '' }
    const o: QuantityOperation = type === 'transfer' ? { ...base, type, from, to } : type === 'writeoff' ? { ...base, type, locationId: loc, reason } : { ...base, type, locationId: loc }
    const r = applyOperation(inv, o, { now: '', id: 'preview', actor: '', knownProductIds: new Set([productId]) })
    return r.ok ? { state: r.state } : { error: r.error }
  }, [inv, qty, productId, type, from, to, loc, reason])

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setDone(null)
    const q = parseQuantity(qty)
    if (!q.ok) { setError(q.error); return }
    const res = inventoryStore.dispatch({ ...op(), quantity: q.value })
    if (!res.ok) { setError(res.error); return }
    setError(''); setQty(''); setComment('')
    setDone(`Операция записана: ${res.movement.id}`)
  }

  const shown = type === 'transfer' ? LOCATIONS : LOCATIONS
  const state = preview && 'state' in preview ? preview.state : null
  const recent = inv.movements.filter((m) => m.productId === productId).slice(0, 5)

  return (
    <>
      <PageHead title="Складские операции" sub="Все изменения остатков выполняются через единую функцию и записываются в историю." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <form onSubmit={submit} noValidate className={`${panel} p-4 sm:p-5`} aria-label="Форма операции">
          <div role="group" aria-label="Тип операции" className="flex flex-wrap gap-1.5">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-pressed={type === t.id} onClick={() => { setType(t.id); setError(''); setDone(null) }}
                className={`h-9 rounded-lg px-3 text-sm font-bold transition ${type === t.id ? 'bg-ink-950 text-white' : 'border border-paper-200 hover:border-ink-950'}`}>{t.label}</button>
            ))}
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="op-filter" className="mb-1 block text-xs font-bold">Товар</label>
              <input id="op-filter" value={filter} onChange={(e) => onFilter(e.target.value)} placeholder="Найти по артикулу или названию" className={`${field} mb-2`} />
              <select id="op-product" aria-label="Выбор товара" value={productId} onChange={(e) => { setProductId(e.target.value); setError(''); setDone(null) }} className={field}>
                {options.map((p) => <option key={p.id} value={p.id}>{p.article} — {p.name}</option>)}
              </select>
            </div>

            {type === 'transfer' ? (
              <>
                <div><label htmlFor="op-from" className="mb-1 block text-xs font-bold">Откуда</label>
                  <select id="op-from" value={from} onChange={(e) => setFrom(e.target.value as LocationId)} className={field}>{shown.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
                <div><label htmlFor="op-to" className="mb-1 block text-xs font-bold">Куда</label>
                  <select id="op-to" value={to} onChange={(e) => setTo(e.target.value as LocationId)} className={field}>{shown.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
              </>
            ) : (
              <div><label htmlFor="op-loc" className="mb-1 block text-xs font-bold">Место хранения</label>
                <select id="op-loc" value={loc} onChange={(e) => setLoc(e.target.value as LocationId)} className={field}>{shown.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>
            )}

            <div>
              <label htmlFor="op-qty" className="mb-1 block text-xs font-bold">Количество, шт.</label>
              <input id="op-qty" value={qty} onChange={(e) => { setQty(e.target.value); setError(''); setDone(null) }} inputMode="numeric" autoComplete="off" placeholder="Целое число" className={`${field} font-mono`} aria-invalid={!!error || (!!preview && 'error' in preview)} />
            </div>

            {type === 'writeoff' && (
              <div><label htmlFor="op-reason" className="mb-1 block text-xs font-bold">Причина списания</label>
                <select id="op-reason" value={reason} onChange={(e) => setReason(e.target.value)} className={field}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
            )}
            <div className="sm:col-span-2">
              <label htmlFor="op-comment" className="mb-1 block text-xs font-bold">Комментарий <span className="font-normal text-ink-600">(по желанию)</span></label>
              <input id="op-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={200} className={field} />
            </div>
          </div>

          <div className="mt-4 min-h-6" aria-live="polite">
            {(error || (preview && 'error' in preview && preview.error)) && <p role="alert" data-testid="op-error" className="text-sm font-semibold text-red-600">{error || (preview && 'error' in preview ? preview.error : '')}</p>}
            {done && <p role="status" data-testid="op-done" className="flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> {done}</p>}
          </div>
          <button type="submit" className={`${btnPrimary} mt-2 w-full sm:w-auto`}>Выполнить операцию</button>
        </form>

        <aside className="space-y-5">
          <section className={panel} aria-label="Остатки выбранного товара">
            <div className="border-b border-paper-200 px-4 py-3"><p className="text-xs text-ink-600">Выбран товар</p><p className="font-bold leading-snug">{product.name}</p><p className="font-mono text-xs text-ink-600">{product.article}</p></div>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-ink-600"><tr><th className="px-4 py-2">Место</th><th className="px-1 py-2">Физ.</th><th className="px-1 py-2">Резерв</th><th className="px-4 py-2 text-right">Доступно</th></tr></thead>
              <tbody>
                {LOCATIONS.map((l) => {
                  const now = levelOf(inv.stock, productId, l.id)
                  const next = state ? levelOf(state.stock, productId, l.id) : null
                  const changed = next && (next.onHand !== now.onHand || next.reserved !== now.reserved)
                  return (
                    <tr key={l.id} className="border-t border-paper-200" data-testid={`level-${l.id}`}>
                      <td className="px-4 py-2 font-semibold">{l.name}</td>
                      <td className="px-1 py-2 font-mono">{now.onHand}{changed && <span className="text-emerald-700"> → {next!.onHand}</span>}</td>
                      <td className="px-1 py-2 font-mono">{now.reserved}{changed && next!.reserved !== now.reserved && <span className="text-emerald-700"> → {next!.reserved}</span>}</td>
                      <td className="px-4 py-2 text-right font-mono font-bold">{availableOf(now)}{changed && <span className="text-emerald-700"> → {availableOf(next!)}</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <p className="border-t border-paper-200 px-4 py-2 text-xs text-ink-600">Доступно = физический остаток − резерв. Стрелка показывает результат до выполнения.</p>
          </section>

          <section className={panel}>
            <h2 className="border-b border-paper-200 px-4 py-3 text-sm font-bold">Последние операции по товару</h2>
            {recent.length === 0 ? <p className="p-4 text-sm text-ink-600">По этому товару операций ещё не было.</p> : (
              <ul className="divide-y divide-paper-200">
                {recent.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2 px-4 py-2 text-sm">
                    <div><TypeBadge type={m.type} /><p className="mt-0.5 text-xs text-ink-600">{fmtDateTime(m.createdAt)} · {placeLabel(m)}</p></div>
                    <span className="font-mono font-semibold">{m.quantity}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  )
}
