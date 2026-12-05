import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { CartProvider } from './lib/cart'
import { usePath, useSearch } from './lib/route'
import { applyMeta, metaFor } from './lib/head'
import { useInventory } from './lib/store'
import { useRemoteVersion } from './catalog/remote'
import Header, { ConceptBar } from './components/Header'
import Hero from './components/Hero'
import LeadModal, { type LeadTopic } from './components/LeadModal'
import VehicleFinder from './components/VehicleFinder'
import { ServiceTeaser, ServicePage } from './components/Service'
import CatalogPage from './components/CatalogPage'
import ProductPage from './components/ProductPage'
import CartPage from './components/CartPage'
import { Link, safeDecode } from './lib/route'
import { Categories, HowToOrder, Contacts, Footer } from './components/Sections'

// Админ-панель грузится отдельным чанком: покупатели её не скачивают.
const AdminApp = lazy(() => import('./admin/AdminApp'))
// Оформление и заявки тоже отдельными чанками: нужны только тем, кто дошёл до корзины.
const CheckoutPage = lazy(() => import('./components/CheckoutPage'))
const AccountPage = lazy(() => import('./components/AccountPage'))
const LegalPage = lazy(() => import('./components/LegalPage'))

const pageFallback = <div className="container-x py-24 text-center text-sm text-ink-600">Загрузка…</div>

export default function App() {
  const [lead, setLead] = useState<LeadTopic>(null)
  useInventory() // перерисовка публичных страниц при изменении остатков
  const remote = useRemoteVersion() // режим серверного каталога: товары пришли с сервера
  const raw = usePath()
  const search = useSearch()
  const path = raw.length > 1 ? raw.replace(/\/$/, '') : raw

  // Метаданные страницы: title, description, robots, canonical, Open Graph, Schema.org (lib/head.ts).
  // remote - карточка товара могла загрузиться с сервера уже после перехода на страницу.
  useEffect(() => { applyMeta(metaFor(path, search)) }, [path, search, remote])

  useEffect(() => {
    const h = window.location.hash.slice(1)
    if (h) window.setTimeout(() => document.getElementById(h)?.scrollIntoView(), 100)
  }, [path])

  const openLead = useCallback((prefill?: string) => setLead({ title: 'Заявка на подбор запчасти', prefill }), [])
  const closeLead = useCallback(() => setLead(null), [])

  let page
  if (path === '/service') page = (<><ServicePage /><Contacts onLead={() => openLead()} /></>)
  else if (path === '/catalog') page = <CatalogPage onLead={openLead} />
  else if (path === '/cart') page = <CartPage />
  else if (path === '/checkout') page = <Suspense fallback={pageFallback}><CheckoutPage /></Suspense>
  else if (path === '/privacy') page = <Suspense fallback={pageFallback}><LegalPage doc="privacy" /></Suspense>
  else if (path === '/consent') page = <Suspense fallback={pageFallback}><LegalPage doc="consent" /></Suspense>
  else if (path === '/account') page = <Suspense fallback={pageFallback}><AccountPage /></Suspense>
  else if (path.startsWith('/product/')) page = <ProductPage key={path} id={safeDecode(path.slice('/product/'.length))} onLead={openLead} />
  else if (path === '/') page = (
    <>
      <Hero onLead={openLead} />
      <VehicleFinder onLead={openLead} />
      <Categories />
      <ServiceTeaser />
      <HowToOrder onLead={() => openLead()} />
      <Contacts onLead={() => openLead()} />
    </>
  )
  else page = (
    <div className="container-x py-20 sm:py-28" data-testid="not-found">
      <p className="num text-sm font-semibold text-ink-500">404</p>
      <h1 className="mt-2 text-[32px] font-bold leading-tight sm:text-[40px]">Такой страницы нет</h1>
      <p className="mt-3 max-w-md text-ink-600">Возможно, ссылка устарела. Начните с главной или каталога.</p>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <Link href="/" className="btn btn-primary px-7">На главную</Link>
        <Link href="/catalog" className="btn btn-outline px-7">Каталог</Link>
      </div>
    </div>
  )

  if (path === '/admin' || path.startsWith('/admin/'))
    return (
      <CartProvider>
        <MotionConfig reducedMotion="user">
          <Suspense fallback={<p className="p-6 text-sm">Загрузка админ-панели…</p>}><AdminApp /></Suspense>
        </MotionConfig>
      </CartProvider>
    )

  return (
    <CartProvider>
      <MotionConfig reducedMotion="user">
        <a href="#main" onClick={(e) => { e.preventDefault(); const m = document.getElementById('main'); m?.focus(); m?.scrollIntoView() }}
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[100] focus:rounded-field focus:bg-amaxi-400 focus:px-4 focus:py-2.5 focus:font-semibold focus:text-ink-950">
          Перейти к содержимому
        </a>
        <ConceptBar />
        <Header onLead={() => openLead()} />
        <main id="main" tabIndex={-1} className="outline-none">{page}</main>
        <Footer />
        <LeadModal topic={lead} onClose={closeLead} />
      </MotionConfig>
    </CartProvider>
  )
}
