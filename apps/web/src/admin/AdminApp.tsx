import { useState } from 'react'
import { AlertTriangle, ArrowLeftRight, ArrowLeft, Boxes, FileUp, History, Inbox, LayoutDashboard, Package, RotateCcw, type LucideIcon } from 'lucide-react'
import { Link, usePath } from '../lib/route'
import { inventoryStore } from '../lib/store'
import { Modal } from '../components/ui'
import { btnGhost } from './adminUi'
import Overview from './Overview'
import ProductsAdmin from './ProductsAdmin'
import StockAdmin from './StockAdmin'
import OperationsAdmin from './OperationsAdmin'
import HistoryAdmin from './HistoryAdmin'
import ImportAdmin from './ImportAdmin'
import RequestsAdmin from './RequestsAdmin'

const NAV: { href: string; label: string; icon: LucideIcon }[] = [
  { href: '/admin', label: 'Обзор', icon: LayoutDashboard },
  { href: '/admin/requests', label: 'Заявки', icon: Inbox },
  { href: '/admin/products', label: 'Товары', icon: Package },
  { href: '/admin/stock', label: 'Остатки', icon: Boxes },
  { href: '/admin/transfers', label: 'Перемещения', icon: ArrowLeftRight },
  { href: '/admin/history', label: 'История операций', icon: History },
  { href: '/admin/import', label: 'Импорт товаров', icon: FileUp },
]

export default function AdminApp() {
  const raw = usePath()
  const path = raw.length > 1 ? raw.replace(/\/$/, '') : raw
  const [confirmReset, setConfirmReset] = useState(false)

  let page
  if (path === '/admin') page = <Overview />
  else if (path === '/admin/requests') page = <RequestsAdmin />
  else if (path === '/admin/products') page = <ProductsAdmin />
  else if (path === '/admin/stock') page = <StockAdmin />
  else if (path === '/admin/transfers') page = <OperationsAdmin />
  else if (path === '/admin/history') page = <HistoryAdmin />
  else if (path === '/admin/import') page = <ImportAdmin />
  else page = <div className="p-6"><h1 className="text-xl font-bold">Раздел не найден</h1><Link href="/admin" className="mt-3 inline-block font-bold underline">К обзору</Link></div>

  return (
    <div className="min-h-dvh bg-[#f3f4f6] text-ink-950">
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 bg-ink-950 px-3 text-white sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden><rect width="32" height="32" rx="8" fill="#ffc400" /><path d="M6 24 16 7l10 17h-5l-5-9-5 9z" fill="#0d0f12" /></svg>
          <span className="font-bold tracking-tight">AMAXI</span>
          <span className="hidden text-sm text-ink-400 sm:inline">Склад и заявки</span>
          <span className="rounded-md bg-amaxi-400 px-2 py-0.5 text-[11px] font-bold text-ink-950">ДЕМО</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setConfirmReset(true)} className="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-ink-400 transition hover:bg-ink-800 hover:text-white">
            <RotateCcw size={15} /> <span className="hidden sm:inline">Сбросить демо-базу</span>
          </button>
          <Link href="/" className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-3 text-sm font-bold transition hover:bg-white/20"><ArrowLeft size={15} /> В магазин</Link>
        </div>
      </header>

      <div role="note" className="flex items-start gap-2 border-b border-amber-300 bg-amber-50 px-3 py-2 text-xs sm:px-5 sm:text-sm">
        <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
        <p><b>Незащищённый демонстрационный интерфейс.</b> Авторизации нет, данные хранятся только в этом браузере (localStorage). Нельзя публиковать в production без настоящей авторизации и серверного учёта.</p>
      </div>

      <div className="lg:grid lg:grid-cols-[216px_1fr]">
        <nav aria-label="Разделы админ-панели" className="flex gap-1 overflow-x-auto bg-ink-900 p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:sticky lg:top-14 lg:h-[calc(100dvh-3.5rem)] lg:flex-col lg:overflow-visible lg:p-3">
          {NAV.map(({ href, label, icon: Icon }) => {
            const on = path === href
            return (
              <Link key={href} href={href} aria-current={on ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-semibold transition ${on ? 'bg-amaxi-400 text-ink-950' : 'text-ink-400 hover:bg-ink-800 hover:text-white'}`}>
                <Icon size={17} /> {label}
              </Link>
            )
          })}
        </nav>
        <main className="min-w-0 p-3 sm:p-6">{page}</main>
      </div>

      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} title="Сбросить демо-базу?">
        <p className="text-sm text-ink-600">Остатки вернутся к начальным значениям, история операций, локальные правки и товары, добавленные импортом, будут удалены. Корзина покупателя и заявки хранятся отдельно и не удаляются (количество в корзине будет приведено к остаткам).</p>
        <div className="mt-6 flex gap-3">
          <button onClick={() => { inventoryStore.resetDemo(); setConfirmReset(false) }} className="h-11 flex-1 rounded-lg bg-red-600 font-bold text-white transition hover:bg-red-700">Сбросить</button>
          <button onClick={() => setConfirmReset(false)} className={`${btnGhost} h-11 flex-1`}>Отмена</button>
        </div>
      </Modal>
    </div>
  )
}
