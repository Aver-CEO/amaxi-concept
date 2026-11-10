import { useState } from 'react'
import { CheckCircle2, ClipboardList, Info, Store, Truck } from 'lucide-react'
import { fmtPrice } from '../lib/catalog'
import { FULFILLMENT_LABEL, ordersStore, useOrders } from '../lib/orders'
import { Link, useSearch } from '../lib/route'
import type { DemoOrder } from '../storage/orderRepository'
import { Breadcrumbs } from './Shop'
import { CheckoutSteps } from './CheckoutPage'

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const m10 = n % 10, m100 = n % 100
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many
}

function OrderCard({ o, fresh }: { o: DemoOrder; fresh: boolean }) {
  return (
    <li id={`order-${o.number}`} data-testid="order-card"
      className={`overflow-hidden rounded-card border bg-paper-0 ${fresh ? 'border-ink-950 shadow-[0_20px_40px_-24px_rgba(13,15,18,0.45)]' : 'border-paper-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-paper-200 bg-paper-50/70 px-5 py-4">
        <div>
          <p className="font-mono text-lg font-extrabold tracking-tight" data-testid="order-number">{o.number}</p>
          <p className="mt-0.5 text-sm text-ink-600"><time dateTime={o.createdAt}>{fmtDate(o.createdAt)}</time></p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amaxi-500/50 bg-amaxi-400/20 px-3 py-1 text-xs font-extrabold" data-testid="order-status">
          <span className="size-1.5 rounded-full bg-amaxi-500" /> Демо-заявка
        </span>
      </div>

      <ul className="divide-y divide-paper-200 px-5">
        {o.lines.map((l) => (
          <li key={l.productId} className="flex flex-col gap-1.5 py-3 text-sm sm:flex-row sm:items-baseline sm:gap-4">
            <span className="min-w-0 flex-1">
              <Link href={`/product/${l.productId}`} className="font-bold hover:underline">{l.name}</Link>
              <span className="mt-0.5 block font-mono text-xs text-ink-600">{l.brand}, арт. {l.article}</span>
            </span>
            <span className="flex items-baseline justify-between gap-4 sm:contents">
              <span className="text-ink-600">{l.qty} × {fmtPrice(l.price)}</span>
              <span className="font-extrabold sm:w-28 sm:text-right">{fmtPrice(l.qty * l.price)}</span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-paper-200 px-5 py-4">
        <span className="inline-flex items-center gap-2 text-sm font-semibold" data-testid="order-fulfillment">
          {o.fulfillment === 'pickup' ? <Store size={17} /> : <Truck size={17} />} {FULFILLMENT_LABEL[o.fulfillment]}
        </span>
        <span className="text-right">
          <span className="mr-2 text-sm text-ink-600">{o.itemsCount} {plural(o.itemsCount, ['товар', 'товара', 'товаров'])}, сумма (демо)</span>
          <span className="text-xl font-extrabold tracking-tight" data-testid="order-total">{fmtPrice(o.total)}</span>
        </span>
      </div>
    </li>
  )
}

export default function AccountPage() {
  const { orders } = useOrders()
  const created = new URLSearchParams(useSearch()).get('created')
  const createdOrder = created ? orders.find((o) => o.number === created) : undefined
  const [confirmClear, setConfirmClear] = useState(false)

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={[{ label: 'Главная', href: '/' }, { label: 'Мои заявки' }]} />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Мои заявки</h1>
            <span className="rounded-full border border-paper-200 px-3 py-1 text-xs font-bold text-ink-600">Локальный демо-кабинет</span>
          </div>
          {createdOrder && <CheckoutSteps current={3} />}
        </div>
      </div>

      <div className="container-x mt-6 max-w-4xl">
        <p className="flex gap-3 rounded-field bg-amaxi-400/15 p-4 text-sm">
          <Info size={18} className="mt-0.5 shrink-0" />
          <span>
            Это не защищённый личный кабинет: вход не требуется, а заявки хранятся только в этом браузере и видны любому, кто им пользуется.
            Заявки демонстрационные и в магазин не передаются.
          </span>
        </p>

        {createdOrder && (
          <div role="status" className="mt-5 flex gap-4 rounded-card border border-emerald-200 bg-emerald-50 p-5" data-testid="order-created">
            <CheckCircle2 size={28} className="shrink-0 text-emerald-700" />
            <div>
              <p className="text-lg font-extrabold">Демо-заявка {createdOrder.number} создана</p>
              <p className="mt-1 text-sm text-ink-600">Корзина очищена. Остатки не изменились, товар не зарезервирован, оплата не требуется.</p>
            </div>
          </div>
        )}

        {orders.length === 0 ? (
          <div className="mt-8 rounded-panel border border-dashed border-paper-200 bg-paper-0 px-6 py-16 text-center" data-testid="orders-empty">
            <span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-paper-50"><ClipboardList size={28} /></span>
            <p className="text-xl font-extrabold">Заявок пока нет</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">Соберите корзину в каталоге и оформите демо-заявку. Она появится здесь.</p>
            <Link href="/catalog" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-7 py-3.5 font-extrabold transition hover:bg-amaxi-500">Перейти в каталог</Link>
          </div>
        ) : (
          <>
            <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="text-lg font-extrabold">{orders.length} {plural(orders.length, ['заявка', 'заявки', 'заявок'])}</h2>
              {confirmClear ? (
                <span className="flex items-center gap-3 text-sm">
                  <span className="text-ink-600">Удалить все демо-заявки из браузера?</span>
                  <button onClick={() => { ordersStore.clearAll(); setConfirmClear(false) }} className="font-bold text-red-600 underline underline-offset-4">Удалить</button>
                  <button onClick={() => setConfirmClear(false)} className="font-bold underline underline-offset-4">Отмена</button>
                </span>
              ) : (
                <button onClick={() => setConfirmClear(true)} className="text-sm font-bold text-ink-600 underline underline-offset-4 hover:text-ink-950">Очистить историю</button>
              )}
            </div>
            <ul className="mt-4 space-y-4" data-testid="orders-list">
              {orders.map((o) => <OrderCard key={o.number} o={o} fresh={o.number === created} />)}
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
