import type { ReactNode } from 'react'
import { availableOf, LOCATIONS, type LocationId, type MovementType, type StockLevel, type StockMovement } from '../domain/inventory'
import { LOW_STOCK_THRESHOLD, levelOf, totalAvailableOf } from '../domain/ledger'
import type { Product } from '../data/products'
import { PartArt } from '../components/Parts'

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })

export const TYPE_LABEL: Record<MovementType, string> = {
  receipt: 'Поступление', writeoff: 'Списание', transfer: 'Перемещение',
  reservation: 'Резерв', reservation_release: 'Снятие резерва', sale: 'Продажа', adjustment: 'Корректировка',
}
const TYPE_STYLE: Partial<Record<MovementType, string>> = {
  receipt: 'bg-emerald-50 text-emerald-800', writeoff: 'bg-red-50 text-red-700', transfer: 'bg-sky-50 text-sky-800',
  reservation: 'bg-amber-50 text-amber-800', reservation_release: 'bg-paper-200 text-ink-600',
}

export const locName = (id?: LocationId) => LOCATIONS.find((l) => l.id === id)?.name ?? '—'

export const placeLabel = (m: StockMovement) =>
  m.type === 'transfer' ? `${locName(m.fromLocationId)} → ${locName(m.toLocationId)}` : locName(m.toLocationId ?? m.fromLocationId)

export function TypeBadge({ type }: { type: MovementType }) {
  return <span className={`inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold ${TYPE_STYLE[type] ?? 'bg-paper-200'}`}>{TYPE_LABEL[type]}</span>
}

export type StockStatus = 'out' | 'low' | 'ok'
export const statusOf = (available: number): StockStatus => (available <= 0 ? 'out' : available <= LOW_STOCK_THRESHOLD ? 'low' : 'ok')

export function StatusBadge({ available }: { available: number }) {
  const s = statusOf(available)
  const cls = s === 'out' ? 'bg-red-50 text-red-700' : s === 'low' ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800'
  const dot = s === 'out' ? 'bg-red-500' : s === 'low' ? 'bg-amber-500' : 'bg-emerald-500'
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-bold ${cls}`}>
      <span className={`size-1.5 rounded-full ${dot}`} /> {s === 'out' ? 'Нет' : s === 'low' ? 'Низкий' : 'В наличии'}
    </span>
  )
}

export function Thumb({ p, size = 'size-11' }: { p: Product; size?: string }) {
  return (
    <span className={`relative block ${size} shrink-0 overflow-hidden rounded-lg bg-[radial-gradient(circle_at_50%_35%,#2c323c,#14171c_75%)]`}>
      <PartArt name={p.art} className="absolute inset-0 m-auto h-[88%] w-[88%]" />
    </span>
  )
}

export function LocalBadge({ children = 'Локальные тестовые данные' }: { children?: ReactNode }) {
  return <span className="inline-flex items-center rounded-md bg-amaxi-400/20 px-2 py-0.5 text-[11px] font-bold text-ink-950">{children}</span>
}

export function PageHead({ title, sub, actions }: { title: string; sub?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-600">{sub}</p>}
      </div>
      {actions}
    </div>
  )
}

export const panel = 'rounded-xl border border-paper-200 bg-paper-0'
export const field = 'h-10 w-full rounded-lg border border-paper-200 bg-paper-0 px-3 text-sm outline-none transition focus:border-ink-950 focus:ring-4 focus:ring-amaxi-400/30'
export const btnPrimary = 'inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-amaxi-400 px-4 text-sm font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.98] disabled:opacity-50'
export const btnGhost = 'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-paper-200 bg-paper-0 px-3 text-sm font-bold transition hover:border-ink-950'

/** Остатки товара по обоим местам. */
export function stockRow(stock: StockLevel[], productId: string) {
  const store = levelOf(stock, productId, 'store')
  const warehouse = levelOf(stock, productId, 'warehouse')
  return { store, warehouse, available: totalAvailableOf(stock, productId), storeAvail: availableOf(store), whAvail: availableOf(warehouse) }
}
