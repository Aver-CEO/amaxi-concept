import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { ArrowLeft, CalendarClock, Car, ClipboardList, History, Inbox, MessageSquareText, Plus, Search, ShoppingCart, Store, Truck, UserRound, Wrench, X } from 'lucide-react'
import { fmtPrice } from '../lib/catalog'
import { FULFILLMENT_LABEL, KIND_LABEL, STATUS_LABEL, requestsStore, useRequests } from '../lib/requests'
import { fmtDay, fmtWish } from '../lib/requestFormat'
import { Link, replaceSearch, useSearch } from '../lib/route'
import { REQUEST_STATUSES, type DemoRequest, type HistoryEntry, type RequestKind, type RequestStatus } from '../storage/requestRepository'
import { PageHead, btnGhost, btnPrimary, field, panel } from './adminUi'

const fmtShort = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })

const STATUS_STYLE: Record<RequestStatus, string> = {
  new: 'bg-amaxi-400/30 text-ink-950',
  in_progress: 'bg-sky-50 text-sky-800',
  waiting: 'bg-violet-50 text-violet-800',
  done: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-paper-200 text-ink-600',
}
const STATUS_DOT: Record<RequestStatus, string> = {
  new: 'bg-amaxi-500', in_progress: 'bg-sky-500', waiting: 'bg-violet-500', done: 'bg-emerald-500', cancelled: 'bg-ink-400',
}

function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold ${STATUS_STYLE[status]}`} data-testid="req-status">
      <span className={`size-1.5 rounded-full ${STATUS_DOT[status]}`} /> {STATUS_LABEL[status]}
    </span>
  )
}

const KIND_ICON: Record<RequestKind, typeof ShoppingCart> = { order: ShoppingCart, parts: Search, service: Wrench }

function KindLabel({ kind }: { kind: RequestKind }) {
  const Icon = KIND_ICON[kind]
  return <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-ink-600"><Icon size={14} /> {KIND_LABEL[kind]}</span>
}

/** Что просит клиент: товары, запрос на подбор или услуга. */
function subjectOf(r: DemoRequest): string {
  if (r.kind === 'order') {
    const first = r.lines[0]
    return r.lines.length > 1 ? `${first.name} и ещё ${r.lines.length - 1}` : `${first.name} × ${first.qty}`
  }
  if (r.kind === 'parts') return r.query ?? 'Без уточнения'
  return r.service
}

function haystack(r: DemoRequest): string {
  const parts = [r.number, r.clientName, r.comment, KIND_LABEL[r.kind], STATUS_LABEL[r.status]]
  if (r.kind === 'order') r.lines.forEach((l) => parts.push(l.name, l.article, l.brand))
  if (r.kind === 'parts') parts.push(r.query)
  if (r.kind === 'service') parts.push(r.service, r.car, r.vin)
  r.history.forEach((h) => { if (h.type === 'note') parts.push(h.text) })
  return parts.filter(Boolean).join(' ').toLowerCase().replace(/ё/g, 'е')
}

type KindFilter = RequestKind | 'all'
const KIND_TABS: { id: KindFilter; label: string }[] = [
  { id: 'all', label: 'Все' }, { id: 'order', label: 'Заказы из корзины' }, { id: 'parts', label: 'Подбор запчастей' }, { id: 'service', label: 'Автосервис' },
]

export default function RequestsAdmin() {
  const { requests } = useRequests()
  const search = new URLSearchParams(useSearch())
  const selectedNumber = search.get('n')
  const [kind, setKind] = useState<KindFilter>('all')
  const [status, setStatus] = useState<RequestStatus | ''>('')
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<'new' | 'old'>('new')
  const [notice, setNotice] = useState<string | null>(null)

  const select = (n: string | null) => replaceSearch(n ? `?n=${encodeURIComponent(n)}` : '')

  const counts = useMemo(() => {
    const c: Record<KindFilter, number> = { all: requests.length, order: 0, parts: 0, service: 0 }
    requests.forEach((r) => { c[r.kind]++ })
    return c
  }, [requests])

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase().replace(/ё/g, 'е')
    const list = requests.filter((r) => (kind === 'all' || r.kind === kind) && (!status || r.status === status) && (!needle || haystack(r).includes(needle)))
    return list.sort((a, b) => (sort === 'new' ? 1 : -1) * (Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.number.localeCompare(a.number)))
  }, [requests, kind, status, q, sort])

  const selected = requests.find((r) => r.number === selectedNumber) ?? null
  const filtered = kind !== 'all' || !!status || !!q.trim()
  const resetFilters = () => { setKind('all'); setStatus(''); setQ('') }

  const addSamples = () => {
    const res = requestsStore.addSamples()
    setNotice(res.ok ? 'Добавлены 4 примера с вымышленными данными.' : res.error)
  }

  return (
    <>
      <PageHead
        title="Заявки"
        sub="Заказы из корзины, подбор запчастей и записи в автосервис, оставленные в этом браузере. Статусы демонстрационные: клиенту ничего не отправляется, товар не резервируется."
        actions={<button onClick={addSamples} className={btnGhost} data-testid="req-samples"><Plus size={15} /> Добавить примеры</button>}
      />
      {notice && (
        <p role="status" className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-paper-200 bg-paper-0 px-3 py-2 text-sm">
          {notice}<button onClick={() => setNotice(null)} aria-label="Скрыть сообщение" className="text-ink-600 hover:text-ink-950"><X size={16} /></button>
        </p>
      )}

      {requests.length === 0 ? (
        <EmptyAll onSamples={addSamples} />
      ) : (
        <div className={`lg:grid lg:items-start lg:gap-4 ${selected ? 'lg:grid-cols-[minmax(0,1fr)_400px]' : ''}`}>
          <section className={selected ? 'hidden lg:block' : ''} aria-label="Список заявок">
            <div className="mb-3 flex gap-1 overflow-x-auto rounded-xl border border-paper-200 bg-paper-0 p-1 [scrollbar-width:none]" role="group" aria-label="Тип обращения">
              {KIND_TABS.map((t) => (
                <button key={t.id} onClick={() => setKind(t.id)} aria-pressed={kind === t.id} data-testid={`req-kind-${t.id}`}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${kind === t.id ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-paper-50 hover:text-ink-950'}`}>
                  {t.label}
                  <span className={`rounded-md px-1.5 text-xs ${kind === t.id ? 'bg-white/15' : 'bg-paper-50'}`}>{counts[t.id]}</span>
                </button>
              ))}
            </div>

            <div className={`${panel} mb-3 grid gap-2 p-3 sm:grid-cols-[1fr_190px_170px]`}>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск по заявкам" placeholder="Номер, товар, автомобиль, комментарий" className={`${field} pl-9`} data-testid="req-search" />
              </div>
              <select value={status} onChange={(e) => setStatus(e.target.value as RequestStatus | '')} aria-label="Статус" className={field} data-testid="req-status-filter">
                <option value="">Все статусы</option>
                {REQUEST_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'old')} aria-label="Сортировка по дате" className={field} data-testid="req-sort">
                <option value="new">Сначала новые</option>
                <option value="old">Сначала старые</option>
              </select>
            </div>

            {rows.length === 0 ? (
              <div className={`${panel} p-8 text-center`} data-testid="req-empty-filtered">
                <p className="font-bold">По этим условиям заявок нет</p>
                <p className="mt-1 text-sm text-ink-600">Измените поиск или фильтры.</p>
                {filtered && <button onClick={resetFilters} className={`${btnGhost} mt-4`}>Сбросить фильтры</button>}
              </div>
            ) : (
              <>
                <RequestTable rows={rows} service={kind === 'service'} compact={!!selected} selected={selectedNumber} onSelect={select} />
                <RequestCards rows={rows} selected={selectedNumber} onSelect={select} />
                <p className="mt-2 text-xs text-ink-600">Показано: {rows.length} из {requests.length}</p>
              </>
            )}
          </section>

          {selected && <RequestDetail key={selected.number} r={selected} onClose={() => select(null)} />}
          {selectedNumber && !selected && (
            <div className={`${panel} p-5 text-sm`}>
              Заявка {selectedNumber} не найдена: возможно, её удалили. <button onClick={() => select(null)} className="font-bold underline">К списку</button>
            </div>
          )}
        </div>
      )}
    </>
  )
}

function EmptyAll({ onSamples }: { onSamples: () => void }) {
  return (
    <div className={`${panel} px-6 py-14 text-center`} data-testid="req-empty">
      <span className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-paper-50"><Inbox size={26} /></span>
      <p className="text-lg font-bold">Заявок пока нет</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
        Заявки появятся здесь, когда в этом браузере оформят заказ из корзины, оставят заявку на подбор запчасти или запишутся в автосервис.
      </p>
      <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
        <button onClick={onSamples} className={btnPrimary}><Plus size={16} /> Добавить примеры</button>
        <Link href="/service#booking" className={`${btnGhost} h-10`}>Открыть запись в автосервис</Link>
        <Link href="/catalog" className={`${btnGhost} h-10`}>Открыть каталог</Link>
      </div>
    </div>
  )
}

type ListProps = { rows: DemoRequest[]; selected: string | null; onSelect: (n: string) => void }

function RequestTable({ rows, service, compact, selected, onSelect }: ListProps & { service: boolean; compact: boolean }) {
  const th = 'px-2 py-2.5 font-semibold'
  return (
    <div className={`${panel} hidden overflow-x-auto md:block`}>
      <table className={`w-full text-sm ${compact ? 'min-w-[600px]' : 'min-w-[760px]'}`} data-testid="req-table">
        <thead className="border-b border-paper-200 bg-paper-50 text-left text-xs text-ink-600">
          {service ? (
            <tr><th className={`${th} pl-3`}>Номер</th><th className={th}>Услуга</th><th className={th}>Автомобиль</th><th className={th}>Желаемая дата</th><th className={th}>Желаемое время</th>{!compact && <th className={th}>Комментарий</th>}<th className={`${th} pr-3`}>Статус</th></tr>
          ) : (
            <tr><th className={`${th} pl-3`}>Номер</th><th className={th}>Тип</th><th className={th}>Создана</th><th className={th}>Клиент</th><th className={th}>Товары или услуга</th>{!compact && <th className={th}>Комментарий</th>}<th className={`${th} pr-3`}>Статус</th></tr>
          )}
        </thead>
        <tbody>
          {rows.map((r) => {
            const on = r.number === selected
            return (
              <tr key={r.number} onClick={() => onSelect(r.number)} data-testid="req-row" aria-selected={on}
                className={`cursor-pointer border-b border-paper-200 align-top transition last:border-0 ${on ? 'bg-amaxi-50' : 'hover:bg-paper-50'}`}>
                <td className="py-2.5 pl-3 pr-2">
                  <button onClick={(e) => { e.stopPropagation(); onSelect(r.number) }} className="whitespace-nowrap font-mono font-bold underline-offset-4 hover:underline" aria-label={`Открыть заявку ${r.number}`}>{r.number}</button>
                  {r.sample && <span className="mt-1 block text-[11px] text-ink-600">пример</span>}
                </td>
                {r.kind === 'service' && service ? (
                  <>
                    <td className="px-2 py-2.5 font-semibold">{r.service}</td>
                    <td className="px-2 py-2.5">{r.car}</td>
                    <td className="whitespace-nowrap px-2 py-2.5">{fmtDay(r.preferredDate)}</td>
                    <td className="whitespace-nowrap px-2 py-2.5">{r.preferredTime ?? '—'}</td>
                  </>
                ) : (
                  <>
                    <td className="px-2 py-2.5"><KindLabel kind={r.kind} /></td>
                    <td className="whitespace-nowrap px-2 py-2.5">{fmtShort(r.createdAt)}</td>
                    <td className="px-2 py-2.5">{r.clientName ?? <span className="text-ink-400">—</span>}</td>
                    <td className="px-2 py-2.5"><p className={`truncate font-semibold ${compact ? 'max-w-[170px]' : 'max-w-[240px]'}`}>{subjectOf(r)}</p>{r.kind === 'order' && <p className="text-xs text-ink-600">{fmtPrice(r.total)}</p>}</td>
                  </>
                )}
                {!compact && <td className="px-2 py-2.5 text-ink-600"><p className="line-clamp-2 max-w-[220px]">{r.comment ?? '—'}</p></td>}
                <td className="py-2.5 pl-2 pr-3"><StatusBadge status={r.status} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function RequestCards({ rows, selected, onSelect }: ListProps) {
  return (
    <ul className="space-y-2 md:hidden" data-testid="req-cards">
      {rows.map((r) => (
        <li key={r.number}>
          <button onClick={() => onSelect(r.number)} data-testid="req-card"
            className={`${panel} block w-full p-3.5 text-left transition ${r.number === selected ? 'border-ink-950' : 'hover:border-ink-400'}`}>
            <span className="flex items-start justify-between gap-2">
              <span className="font-mono font-bold">{r.number}</span>
              <StatusBadge status={r.status} />
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><KindLabel kind={r.kind} /><span className="text-xs text-ink-600">{fmtShort(r.createdAt)}</span></span>
            <span className="mt-2 block text-sm font-semibold">{subjectOf(r)}</span>
            {r.kind === 'service' && <span className="mt-0.5 block text-xs text-ink-600">{r.car} · пожелание: {fmtWish(r.preferredDate, r.preferredTime)}</span>}
            {r.comment && <span className="mt-1 line-clamp-2 block text-xs text-ink-600">{r.comment}</span>}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Row({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-3 py-2 text-sm">
      <dt className="flex items-start gap-1.5 text-ink-600">{icon}{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  )
}

function historyText(h: HistoryEntry): ReactNode {
  if (h.type === 'created') return 'Заявка создана'
  if (h.type === 'status') return <>Статус: {STATUS_LABEL[h.from]} → <b>{STATUS_LABEL[h.to]}</b></>
  return <>Комментарий: {h.text}</>
}

function RequestDetail({ r, onClose }: { r: DemoRequest; onClose: () => void }) {
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  const setStatus = (s: RequestStatus) => {
    if (s === r.status) return
    const res = requestsStore.setStatus(r.number, s)
    setError(res.ok ? null : res.error)
  }
  const submitNote = (e: FormEvent) => {
    e.preventDefault()
    const res = requestsStore.addNote(r.number, note)
    if (res.ok) { setNote(''); setError(null) } else setError(res.error)
  }

  return (
    <aside className={`${panel} lg:sticky lg:top-20`} aria-label={`Заявка ${r.number}`} data-testid="req-detail">
      <div className="flex items-start justify-between gap-3 border-b border-paper-200 p-4">
        <div className="min-w-0">
          <button onClick={onClose} className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-ink-600 hover:text-ink-950 lg:hidden"><ArrowLeft size={15} /> Ко всем заявкам</button>
          <h2 className="font-mono text-lg font-bold" data-testid="req-detail-number">{r.number}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1"><KindLabel kind={r.kind} /><span className="text-xs text-ink-600">создана {fmtShort(r.createdAt)}</span></p>
          {r.sample && <p className="mt-1 text-xs font-semibold text-ink-600">Пример с вымышленными данными</p>}
        </div>
        <button onClick={onClose} aria-label="Закрыть карточку заявки" className="hidden size-8 shrink-0 place-items-center rounded-lg text-ink-600 hover:bg-paper-50 hover:text-ink-950 lg:grid"><X size={18} /></button>
      </div>

      <div className="border-b border-paper-200 p-4">
        <p className="mb-2 text-sm font-bold">Статус</p>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-2" role="group" aria-label="Статус заявки">
          {REQUEST_STATUSES.map((s) => {
            const on = r.status === s
            return (
              <button key={s} onClick={() => setStatus(s)} aria-pressed={on} data-testid={`req-set-${s}`}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm font-semibold transition ${on ? 'border-ink-950 bg-ink-950 text-white' : 'border-paper-200 hover:border-ink-950'}`}>
                <span className={`size-2 shrink-0 rounded-full ${STATUS_DOT[s]}`} /> {STATUS_LABEL[s]}
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-xs text-ink-600">Демо-статус: клиенту ничего не отправляется, остатки и резервы не меняются.</p>
        {error && <p role="alert" className="mt-2 text-sm font-medium text-red-600">{error}</p>}
      </div>

      <dl className="divide-y divide-paper-200 border-b border-paper-200 px-4 py-1">
        <Row icon={<UserRound size={15} className="mt-0.5" />} label="Клиент">
          {r.clientName ?? 'Имя не указано'}
          <span className="block text-xs text-ink-600">Телефон в демо не сохраняется. Имя хранится первой буквой (тестовое — полностью).</span>
        </Row>
        {r.kind === 'order' && (
          <>
            <Row icon={r.fulfillment === 'pickup' ? <Store size={15} className="mt-0.5" /> : <Truck size={15} className="mt-0.5" />} label="Получение">{FULFILLMENT_LABEL[r.fulfillment]}</Row>
            <Row icon={<ShoppingCart size={15} className="mt-0.5" />} label="Товары">
              <ul className="space-y-1.5" data-testid="req-lines">
                {r.lines.map((l) => (
                  <li key={l.productId}>
                    <Link href={`/product/${l.productId}`} className="font-semibold hover:underline">{l.name}</Link>
                    <span className="block font-mono text-xs text-ink-600">{l.brand}, {l.article} · {l.qty} × {fmtPrice(l.price)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 font-bold">Итого {fmtPrice(r.total)}</p>
            </Row>
          </>
        )}
        {r.kind === 'parts' && <Row icon={<Search size={15} className="mt-0.5" />} label="Что подобрать"><span className="font-semibold">{r.query ?? 'Не указано'}</span></Row>}
        {r.kind === 'service' && (
          <>
            <Row icon={<Wrench size={15} className="mt-0.5" />} label="Услуга"><span className="font-semibold">{r.service}</span></Row>
            <Row icon={<Car size={15} className="mt-0.5" />} label="Автомобиль">{r.car}{r.vin && <span className="block font-mono text-xs text-ink-600">VIN {r.vin}</span>}</Row>
            <Row icon={<CalendarClock size={15} className="mt-0.5" />} label="Желаемое время">
              {fmtWish(r.preferredDate, r.preferredTime)}
              <span className="mt-1 inline-flex rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800" data-testid="req-unconfirmed">Пожелание клиента, не подтверждено</span>
            </Row>
          </>
        )}
        <Row icon={<MessageSquareText size={15} className="mt-0.5" />} label="Комментарий клиента"><span className="whitespace-pre-line">{r.comment ?? '—'}</span></Row>
      </dl>

      <form onSubmit={submitNote} className="border-b border-paper-200 p-4">
        <label htmlFor="req-note" className="mb-1.5 block text-sm font-bold">Комментарий сотрудника</label>
        <textarea id="req-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} placeholder="Например: уточнить год выпуска"
          className="w-full rounded-lg border border-paper-200 bg-paper-0 px-3 py-2 text-sm outline-none transition focus:border-ink-950 focus:ring-4 focus:ring-amaxi-400/30" data-testid="req-note" />
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="text-xs text-ink-600">Запишется в историю. Телефоны и e-mail скрываются.</span>
          <button type="submit" disabled={!note.trim()} className={btnPrimary} data-testid="req-note-add">Добавить</button>
        </div>
      </form>

      <div className="p-4">
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold"><History size={15} /> История изменений</p>
        <ol className="space-y-2.5" data-testid="req-history">
          {[...r.history].reverse().map((h, i) => (
            <li key={`${h.at}-${i}`} className="relative border-l-2 border-paper-200 pl-3 text-sm" data-testid="req-history-item">
              <p>{historyText(h)}</p>
              <p className="text-xs text-ink-600">{fmtShort(h.at)} · {h.actor}</p>
            </li>
          ))}
        </ol>
      </div>
      <p className="flex items-center gap-1.5 border-t border-paper-200 px-4 py-3 text-xs text-ink-600"><ClipboardList size={14} /> История хранится только в этом браузере.</p>
    </aside>
  )
}
