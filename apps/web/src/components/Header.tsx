import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { IconCart, IconClose, IconMenu, IconPhone } from './icons'
import { CONTACTS } from '../data/content'
import { Link, usePath } from '../lib/route'
import { useCart } from '../lib/cart'

export const NAV = [
  { href: '/catalog', label: 'Каталог' },
  { href: '/service', label: 'Автосервис' },
  { href: '/#how', label: 'Как заказать' },
  { href: '/#contacts', label: 'Контакты' },
]

export function Logo({ light = true }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="AMAXI, на главную">
      <svg viewBox="0 0 32 32" className="size-9" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#ffc400" />
        <path d="M6 24 16 7l10 17h-5l-5-9-5 9z" fill="#0d0f12" />
      </svg>
      <span className={`text-xl font-bold tracking-tight ${light ? 'text-white' : 'text-ink-950'}`}>AMAXI</span>
    </Link>
  )
}

/** Плашка над шапкой: сайт не официальный, это концепт студии. */
export function ConceptBar() {
  return (
    <aside className="bg-amaxi-400 text-ink-950" aria-label="О проекте" data-testid="concept-bar">
      <p className="container-x py-1.5 text-center text-[13px] font-semibold leading-snug">
        Концепт редизайна от aver.<span className="hidden font-normal sm:inline"> Не официальный сайт AMAXI: цены и наличие условные, заявки никуда не отправляются.</span>
      </p>
    </aside>
  )
}

export default function Header({ onLead }: { onLead: () => void }) {
  const path = usePath()
  const { count } = useCart()
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 8)
    f(); window.addEventListener('scroll', f, { passive: true })
    return () => window.removeEventListener('scroll', f)
  }, [])

  // Мобильное меню - модальное: фокус переходит внутрь, Tab не выходит наружу, Esc закрывает, фокус возвращается на кнопку.
  const menuRef = useRef<HTMLElement>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    document.body.style.overflow = 'hidden'
    const focusables = () => [...(menuRef.current?.querySelectorAll<HTMLElement>('a[href], button') ?? [])]
    const t = window.setTimeout(() => focusables()[0]?.focus(), 50)
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); return }
      if (e.key !== 'Tab') return
      const f = focusables(); if (!f.length) return
      const first = f[0], last = f[f.length - 1]
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
      else if (!menuRef.current?.contains(document.activeElement)) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', k)
    const toggle = toggleRef.current
    return () => { window.clearTimeout(t); document.body.style.overflow = ''; document.removeEventListener('keydown', k); toggle?.focus() }
  }, [open])

  return (
    <header className={`sticky top-0 z-50 border-b bg-ink-950 transition-colors duration-150 ${scrolled ? 'border-ink-800' : 'border-transparent'}`}>
      <div className="container-x flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-3"><Logo /><span className="rounded-[4px] border border-white/15 px-2 py-0.5 whitespace-nowrap text-[11px] font-semibold text-ink-400"><span className="xl:hidden">Демо-проект</span><span className="hidden xl:inline">Демонстрационный проект</span></span></div>
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Основная навигация">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? 'page' : undefined} className={`whitespace-nowrap rounded-field px-3 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-ink-800 hover:text-white ${path === n.href ? 'text-amaxi-400' : 'text-ink-400'}`}>{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-1 sm:gap-2">
          <Link href="/account" aria-current={path === '/account' ? 'page' : undefined}
            className={`hidden whitespace-nowrap rounded-field px-3 py-2 text-sm font-semibold transition-colors duration-150 hover:bg-ink-800 hover:text-white lg:block ${path === '/account' ? 'text-amaxi-400' : 'text-ink-400'}`}>
            Мои заявки
          </Link>
          <Link href="/cart" aria-label={`Корзина, товаров: ${count}`} className="relative grid size-11 place-items-center md:size-10 rounded-lg text-white transition-colors duration-150 hover:bg-ink-800">
            <IconCart size={22} />
            {count > 0 && <span data-testid="header-cart-count" className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-[4px] bg-amaxi-400 px-1 text-[11px] font-bold leading-5 text-ink-950">{count}</span>}
          </Link>
          <a href={CONTACTS.phoneHref} className="hidden items-center gap-2 whitespace-nowrap px-2 text-sm font-bold text-white transition-colors duration-150 hover:text-amaxi-400 2xl:flex">
            <IconPhone size={16} /> <span className="num">{CONTACTS.phoneDisplay}</span>
          </a>
          <button onClick={onLead} className="hidden whitespace-nowrap rounded-field bg-amaxi-400 px-4 py-2.5 text-sm font-bold text-ink-950 transition-colors duration-150 hover:bg-amaxi-500 sm:block">
            Подобрать запчасть
          </button>
          <button ref={toggleRef} onClick={() => setOpen(true)} aria-label="Открыть меню" aria-expanded={open}
            className="grid size-11 place-items-center rounded-lg text-white md:size-10 transition-colors duration-150 hover:bg-ink-800 lg:hidden">
            <IconMenu size={22} />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[70] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
            <motion.aside ref={menuRef} role="dialog" aria-modal="true" aria-label="Меню"
              className="absolute right-0 top-0 flex h-full w-[86%] max-w-sm flex-col bg-ink-950 p-5 shadow-2xl"
              initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <div className="mb-6 flex items-center justify-between">
                <Logo />
                <button onClick={() => setOpen(false)} aria-label="Закрыть меню" className="grid size-11 md:size-10 place-items-center rounded-lg text-white hover:bg-ink-800"><IconClose size={22} /></button>
              </div>
              <nav className="flex flex-col" aria-label="Мобильная навигация">
                {NAV.map((n) => (
                  <Link key={n.href} href={n.href} onClick={() => setOpen(false)}
                    className="flex items-center justify-between border-b border-ink-800 py-4 text-lg font-bold text-white transition-colors duration-150 hover:text-amaxi-400">
                    {n.label}
                  </Link>
                ))}
                <Link href="/account" onClick={() => setOpen(false)}
                  className="flex items-center justify-between border-b border-ink-800 py-4 text-lg font-bold text-white transition-colors duration-150 hover:text-amaxi-400">
                  Мои заявки
                </Link>
              </nav>
              <div className="mt-auto space-y-3">
                <a href={CONTACTS.phoneHref} className="flex items-center justify-center gap-2 rounded-field border border-ink-800 py-3.5 font-bold text-white">
                  <IconPhone size={18} /> <span className="num">{CONTACTS.phoneDisplay}</span>
                </a>
                <button onClick={() => { setOpen(false); onLead() }} className="w-full rounded-field bg-amaxi-400 py-3.5 font-bold text-ink-950">Подобрать запчасть</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
