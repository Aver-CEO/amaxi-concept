import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronRight, Minus, Plus, ShoppingCart, Check } from 'lucide-react'
import type { Product } from '../data/products'
import { availableQty, fmtPrice } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { PartArt } from './Parts'

export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Навигация по каталогу" className="flex flex-wrap items-center gap-1 text-sm text-ink-600">
      {items.map((it, i) => (
        <span key={i} className="flex items-center gap-1">
          {i > 0 && <ChevronRight size={14} className="text-ink-400" />}
          {it.href ? <Link href={it.href} className="transition hover:text-ink-950 hover:underline">{it.label}</Link> : <span className="font-semibold text-ink-950" aria-current="page">{it.label}</span>}
        </span>
      ))}
    </nav>
  )
}

export function StockBadge({ qty }: { qty: number }) {
  return qty > 0 ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800">
      <span className="size-1.5 rounded-full bg-emerald-600" /> В наличии: {qty} шт.
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-paper-200 px-2.5 py-1 text-xs font-bold text-ink-600">
      <span className="size-1.5 rounded-full bg-ink-400" /> Нет в наличии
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
        className="h-full w-12 bg-transparent text-center font-mono text-base font-semibold outline-none"
      />
      <button type="button" onClick={() => set(value + 1)} disabled={value >= max} aria-label="Увеличить количество" className="grid h-full w-11 place-items-center rounded-r-field transition hover:bg-paper-50 disabled:opacity-30"><Plus size={16} /></button>
    </div>
  )
}

export function ProductTile({ p, className = '' }: { p: Product; className?: string }) {
  return (
    <span className={`relative block overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#2c323c,#14171c_72%)] ${className}`}>
      <PartArt name={p.art} className="absolute inset-0 m-auto h-[86%] w-[86%] transition duration-500 ease-out group-hover:scale-105" />
    </span>
  )
}

export function ProductCard({ p, view }: { p: Product; view: 'grid' | 'list' }) {
  const cart = useCart()
  const avail = availableQty(p.id)
  const inCart = cart.qtyOf(p.id)
  const canAdd = avail - inCart > 0
  const [flash, setFlash] = useState(false)
  const add = () => { cart.add(p.id, 1); setFlash(true); window.setTimeout(() => setFlash(false), 1200) }
  const href = `/product/${p.id}`
  const list = view === 'list'

  return (
    <motion.article layout="position" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}
      className={`group flex overflow-hidden rounded-card border border-paper-200 bg-paper-0 transition duration-300 hover:border-ink-950/20 hover:shadow-xl ${list ? 'flex-row' : 'flex-col'}`}>
      <Link href={href} aria-label={p.name} className={list ? 'w-28 shrink-0 sm:w-48' : ''}>
        <ProductTile p={p} className={list ? 'h-full min-h-28' : 'aspect-[4/3]'} />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        <span className="text-xs font-bold text-ink-600">{p.brand}</span>
        <Link href={href} className="mt-0.5 text-[15px] font-extrabold leading-snug hover:underline">{p.name}</Link>
        <span className="mt-1 font-mono text-xs text-ink-600">Арт. {p.article}</span>
        <div className="mt-2"><StockBadge qty={avail} /></div>
        <div className={`mt-auto flex gap-3 pt-4 ${list ? 'flex-col sm:flex-row sm:items-end sm:justify-between' : 'items-end justify-between'}`}>
          <div>
            <span className="text-xl font-extrabold tracking-tight">{fmtPrice(p.price)}</span>
            <span className="ml-1.5 text-[10px] font-semibold text-ink-400">демо-цена</span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <button onClick={add} disabled={!canAdd}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-field bg-amaxi-400 px-4 text-sm font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.97] disabled:bg-paper-200 disabled:text-ink-600 disabled:active:scale-100">
              {flash ? <Check size={16} /> : <ShoppingCart size={16} />}
              {avail === 0 ? 'Нет в наличии' : !canAdd ? 'Весь остаток в корзине' : flash ? 'Добавлено' : 'В корзину'}
            </button>
            {inCart > 0 && <span className="text-[11px] font-semibold text-ink-600">В корзине: {inCart}</span>}
          </div>
        </div>
      </div>
    </motion.article>
  )
}

export function DemoNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="rounded-field bg-amaxi-400/15 px-4 py-2.5 text-sm">
      <b>Тестовые данные.</b> {children ?? 'Товары, бренды, артикулы, цены и остатки вымышлены и не являются предложениями AMAXI.'}
    </p>
  )
}
