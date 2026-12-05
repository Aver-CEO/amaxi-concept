import { useMemo } from 'react'
import { Link } from '../lib/route'
import { getProducts, useInventory } from '../lib/store'
import { useRequests } from '../lib/requests'
import { LOW_STOCK_THRESHOLD } from '@amaxi/domain'
import { PageHead, StatusBadge, Thumb, TypeBadge, fmtDateTime, panel, placeLabel, statusOf, stockRow } from './adminUi'

export default function Overview() {
  const inv = useInventory()
  const { requests } = useRequests()
  const newCount = requests.filter((r) => r.status === 'new').length
  const m = useMemo(() => {
    const products = getProducts()
    const rows = products.map((p) => ({ p, ...stockRow(inv.stock, p.id) }))
    const sum = (loc: 'store' | 'warehouse') => inv.stock.filter((s) => s.locationId === loc).reduce((n, s) => n + s.onHand, 0)
    return {
      positions: products.length,
      warehouse: sum('warehouse'),
      store: sum('store'),
      zero: rows.filter((r) => statusOf(r.available) === 'out'),
      low: rows.filter((r) => statusOf(r.available) === 'low'),
    }
  }, [inv])
  const products = getProducts()
  const name = (id: string) => products.find((p) => p.id === id)

  const cards = [
    { label: 'Товарных позиций', value: m.positions, id: 'positions' },
    { label: 'Единиц на складе', value: m.warehouse, id: 'warehouse' },
    { label: 'Единиц в магазине', value: m.store, id: 'store' },
    { label: 'Нулевой остаток', value: m.zero.length, id: 'zero', tone: m.zero.length ? 'text-red-700' : '' },
    { label: `Низкий остаток (≤ ${LOW_STOCK_THRESHOLD})`, value: m.low.length, id: 'low', tone: m.low.length ? 'text-amber-700' : '' },
  ]
  const attention = [...m.zero, ...m.low].slice(0, 8)

  return (
    <>
      <PageHead title="Обзор" sub="Показатели считаются из текущего состояния склада в этом браузере." />
      <Link href="/admin/requests" className={`${panel} mb-3 flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors duration-150 hover:border-ink-950`} data-testid="overview-requests">
        <span>Новых заявок: <b className="font-mono">{newCount}</b> <span className="text-ink-600">из {requests.length}</span></span>
        <span className="font-bold underline underline-offset-4">Открыть заявки</span>
      </Link>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.id} className={`${panel} p-4`}>
            <p className="text-xs font-semibold text-ink-600">{c.label}</p>
            <p data-testid={`metric-${c.id}`} className={`mt-2 font-mono text-3xl font-semibold tracking-tight ${c.tone ?? ''}`}>{c.value.toLocaleString('ru-RU')}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <section className={panel}>
          <div className="flex items-center justify-between border-b border-paper-200 px-4 py-3">
            <h2 className="font-bold">Последние операции</h2>
            <Link href="/admin/history" className="text-sm font-bold underline underline-offset-4">Вся история</Link>
          </div>
          {inv.movements.length === 0 ? (
            <p className="p-6 text-sm text-ink-600">Операций пока нет. Создайте поступление, списание или перемещение в разделе «Перемещения».</p>
          ) : (
            <ul className="divide-y divide-paper-200">
              {inv.movements.slice(0, 8).map((mv) => (
                <li key={mv.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2"><TypeBadge type={mv.type} /><span className="truncate font-semibold">{name(mv.productId)?.name}</span></div>
                    <p className="mt-0.5 text-xs text-ink-600">{fmtDateTime(mv.createdAt)} · {placeLabel(mv)}</p>
                  </div>
                  <span className="shrink-0 font-semibold"><span className="font-mono">{mv.quantity}</span> шт.</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={panel}>
          <div className="flex items-center justify-between border-b border-paper-200 px-4 py-3">
            <h2 className="font-bold">Требуют внимания</h2>
            <Link href="/admin/stock" className="text-sm font-bold underline underline-offset-4">Остатки</Link>
          </div>
          {attention.length === 0 ? <p className="p-6 text-sm text-ink-600">Все позиции в наличии.</p> : (
            <ul className="divide-y divide-paper-200">
              {attention.map((r) => (
                <li key={r.p.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Thumb p={r.p} size="size-9" />
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{r.p.name}</p><p className="font-mono text-xs text-ink-600">{r.p.article}</p></div>
                  <div className="text-right"><StatusBadge available={r.available} /><p className="mt-0.5 text-xs text-ink-600">доступно <span className="font-mono">{r.available}</span></p></div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
