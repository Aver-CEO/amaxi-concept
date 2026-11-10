import { Suspense, lazy, useCallback, useEffect, useState } from 'react'
import { MotionConfig } from 'motion/react'
import { CartProvider } from './lib/cart'
import { usePath } from './lib/route'
import { useInventory } from './lib/store'
import Header from './components/Header'
import Hero from './components/Hero'
import LeadModal, { type LeadTopic } from './components/LeadModal'
import VehicleFinder from './components/VehicleFinder'
import { PartDefs } from './components/Parts'
import { ServiceTeaser, ServicePage } from './components/Service'
import CatalogPage from './components/CatalogPage'
import ProductPage from './components/ProductPage'
import CartPage from './components/CartPage'
import { Link } from './lib/route'
import { Categories, HowToOrder, Contacts, Footer } from './components/Sections'

// Админ-панель грузится отдельным чанком: покупатели её не скачивают.
const AdminApp = lazy(() => import('./admin/AdminApp'))
// Оформление и заявки тоже отдельными чанками: нужны только тем, кто дошёл до корзины.
const CheckoutPage = lazy(() => import('./components/CheckoutPage'))
const AccountPage = lazy(() => import('./components/AccountPage'))

const pageFallback = <div className="container-x py-24 text-center text-sm text-ink-600">Загрузка…</div>

function titleFor(path: string): string {
  if (path.startsWith('/admin')) return 'Админ-панель AMAXI (демо)'
  if (path === '/service') return 'Автосервис AMAXI (демо-концепт)'
  if (path === '/catalog') return 'Каталог — AMAXI (демо-концепт)'
  if (path === '/cart') return 'Корзина — AMAXI (демо-концепт)'
  if (path === '/checkout') return 'Оформление заявки — AMAXI (демо-концепт)'
  if (path === '/account') return 'Мои заявки — AMAXI (демо-концепт)'
  if (path.startsWith('/product/')) return 'Товар — AMAXI (демо-концепт)'
  return 'AMAXI — автозапчасти (демо-концепт)'
}

export default function App() {
  const [lead, setLead] = useState<LeadTopic>(null)
  useInventory() // перерисовка публичных страниц при изменении остатков
  const raw = usePath()
  const path = raw.length > 1 ? raw.replace(/\/$/, '') : raw

  useEffect(() => {
    document.title = titleFor(path)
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
  else if (path === '/account') page = <Suspense fallback={pageFallback}><AccountPage /></Suspense>
  else if (path.startsWith('/product/')) page = <ProductPage key={path} id={decodeURIComponent(path.slice('/product/'.length))} onLead={openLead} />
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
    <div className="container-x py-24 text-center">
      <h1 className="text-2xl font-extrabold">Страница не найдена</h1>
      <Link href="/" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-6 py-3 font-extrabold">На главную</Link>
    </div>
  )

  if (path === '/admin' || path.startsWith('/admin/'))
    return (
      <CartProvider>
        <MotionConfig reducedMotion="user">
          <PartDefs />
          <Suspense fallback={<p className="p-6 text-sm">Загрузка админ-панели…</p>}><AdminApp /></Suspense>
        </MotionConfig>
      </CartProvider>
    )

  return (
    <CartProvider>
      <MotionConfig reducedMotion="user">
        <PartDefs />
        <Header onLead={() => openLead()} />
        <main>{page}</main>
        <Footer />
        <LeadModal topic={lead} onClose={closeLead} />
      </MotionConfig>
    </CartProvider>
  )
}
