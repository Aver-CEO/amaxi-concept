import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, Minus, Plus, ShoppingCart, Check } from 'lucide-react'
import type { Product } from '../data/products'
import { availableQty, fmtPrice } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { PartArt, artFor } from './Parts'

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Навигация по каталогу" className="flex flex-wrap items-center gap-1 text-sm text-ink-600">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={14} className="text-ink-400" />}
          {it.href ? <Link href={it.href} className="transition hover:text-ink-950 hover:underline">{it.label}</Link> : <span className="font-medium text-ink-950" aria-current="page">{it.label}</span>}
        </span>
      ))}
    </nav>
  )
}

/** Статус наличия: зелёный — есть, серый — нет, янтарный — мало (до 3 шт.). */
export function StockBadge({ qty, compact = false }: { qty: number; compact?: boolean }) {
  const tone = qty === 0 ? 'none' : qty <= 3 ? 'low' : 'ok'
  const dot = { ok: 'bg-emerald-600', low: 'bg-amber-500', none: 'bg-ink-400' }[tone]
  const text = { ok: 'text-emerald-800', low: 'text-amber-800', none: 'text-ink-600' }[tone]
  const label = qty === 0 ? 'Нет в наличии' : compact ? `В наличии ${qty} шт.` : `В наличии: ${qty} шт.`
  return (
    <span className={`num inline-flex items-center gap-1.5 text-[13px] font-semibold ${text}`}>
      <span className={`size-2 rounded-full ${dot}`} aria-hidden /> {label}
    </span>
  )
}

export function QtyStepper({ value, max, onChange, label = 'Количество' }: { value: number; max: number; onChange: (n: number) => void; label?: string }) {
  const set = (n: number) => onChange(Math.max(max > 0 ? 1 : 0, Math.min(Math.floor(Number.isFinite(n) ? n : 1), max)))
  return (
    <div className="inline-flex h-12 items-center rounded-field border border-paper-200 bg-paper-0" role="group" aria-label={label}>
      <button type="button" onClick={() => set(value - 1)} disabled={value <= 1} aria-label="Уменьшить количество" className="grid h-full w-11 place-items-center rounded-l-field transition hover:bg-paper-50 disabled:opacity-30"><Minus size={16} /></button>
      <input
        value={value} inputMode="numeric" aria-label={label}
        onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); set(d === '' ? 1 : Number(d)) }}
        className="num h-full w-12 bg-transparent text-center text-base font-semibold outline-none"
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Увеличить количество" className="grid h-full w-11 place-items-center rounded-r-field transition hover:bg-paper-50 disabled:opacity-30"><Plus size={16} /></button>
    </div>
  )
}

/** Плитка с технической иллюстрацией типа товара (не фотография артикула). */
export function ProductTile({ p, className = '' }: { p: Product; className?: string }) {
  return (
    <span className={`art-tile ${className}`} title="Иллюстрация типа товара">
      <PartArt name={artFor(p)} className="absolute inset-0 m-auto h-[80%] w-[80%]" />
    </span>
  )
}

export function ProductCard({ p, view }: { p: Product; view: 'grid' | 'list' }) {
  const cart = useCart()
  const avail = availableQty(p.id)
  const inCart = cart.qtyOf(p.id)
  const canAdd = avail - inCart > 0
  const [flash, setFlash] = useState(false)
  const add = () => { cart.add(p.id, 1); setFlash(true); window.setTimeout(() => setFlash(false), 1400) }
  const href = `/product/${p.id}`
  const list = view === 'list'

  return (
    // layout="position": при смене фильтров и сортировки карточки плавно переезжают на новые места, новые — проявляются.
    <motion.article layout="position" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
      className={`group relative flex overflow-hidden rounded-card border border-paper-200 bg-paper-0 transition-colors duration-200 hover:border-ink-400 ${list ? 'flex-row' : 'flex-col'}`}>
      <Link href={href} aria-label={p.name} className={list ? 'w-28 shrink-0 sm:w-44' : ''}>
        <ProductTile p={p} className={list ? 'h-full min-h-32' : 'aspect-[4/3]'} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <div className="flex items-baseline justify-between gap-3 text-xs">
          <span className="font-semibold text-ink-600">{p.brand}</span>
          <span className="truncate font-mono text-ink-400">{p.article}</span>
        </div>
        <Link href={href} className="mt-1.5 line-clamp-2 text-[15px] font-semibold leading-snug hover:underline">{p.name}</Link>
        <div className="mt-2"><StockBadge qty={avail} compact /></div>
        <div className="mt-auto flex flex-col gap-3 pt-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="leading-none">
            <span className="num text-xl font-bold tracking-tight sm:text-[22px]">{fmtPrice(p.price)}</span>
            <span className="mt-1 block text-[11px] font-medium text-ink-400">демо-цена</span>
          </div>
          <div className="flex flex-col items-stretch gap-1 sm:items-end">
            <button onClick={add} disabled={!canAdd} aria-label={canAdd ? `В корзину: ${p.name}` : undefined}
              className={`btn h-10 w-full px-3.5 text-sm sm:w-auto ${flash ? 'btn-dark' : 'btn-primary'}`}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={flash ? 'ok' : 'add'} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }} className="inline-flex items-center gap-1.5">
                  {flash ? <Check size={16} /> : <ShoppingCart size={16} />}
                  {avail === 0 ? 'Нет в наличии' : !canAdd ? 'Весь остаток в корзине' : flash ? 'Добавлено' : 'В корзину'}
                </motion.span>
              </AnimatePresence>
            </button>
            {inCart > 0 && <span className="num text-[11px] font-medium text-ink-600">В корзине: {inCart}</span>}
          </div>
        </div>
      </div>
    </motion.article>
  )
}

export function DemoNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="rounded-field border border-amaxi-400/50 bg-amaxi-50 px-4 py-2.5 text-sm text-ink-800">
      <b className="font-semibold text-ink-950">Тестовые данные.</b>{' '}
      {children ?? 'Товары, бренды, артикулы, цены и остатки вымышлены и не являются предложениями AMAXI. Изображения — схематичные иллюстрации типа детали, а не фотографии товаров.'}
    </p>
  )
}
