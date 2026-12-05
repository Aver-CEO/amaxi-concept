import { IconSpinner, IconTrash } from './icons'
import { availableQty, fmtPrice, getProduct } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { Breadcrumbs, DemoNote, ProductTile, QtyStepper } from './Shop'

export default function CartPage() {
  const cart = useCart()
  const rows = cart.lines.flatMap((l) => { const p = getProduct(l.productId); return p ? [{ p, qty: l.qty }] : [] })

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={[{ label: 'Главная', href: '/' }, { label: 'Корзина' }]} />
          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">Корзина</h1>
        </div>
      </div>

      <div className="container-x mt-6">
        <DemoNote>Товары и цены в корзине демонстрационные.</DemoNote>
        {cart.notice && (
          <p role="status" className="mt-4 flex items-start justify-between gap-3 rounded-field border border-amber-300 bg-amber-50 p-3 text-sm">
            <span>{cart.notice}</span>
            <button onClick={cart.dismissNotice} className="shrink-0 font-bold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">Закрыть</button>
          </p>
        )}

        {cart.pending && (
          <p role="status" className="mt-4 inline-flex items-center gap-2 text-sm text-ink-600" data-testid="cart-pending">
            <IconSpinner size={16} className="motion-safe:animate-spin" /> Загружаем товары корзины из каталога…
          </p>
        )}

        {rows.length === 0 && cart.pending ? null : rows.length === 0 ? (
          <div className="mt-8 rounded-panel border border-dashed border-paper-200 bg-paper-0 px-6 py-16 text-center">
            <p className="text-xl font-bold">Корзина пуста</p>
            <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">Найдите деталь в каталоге и добавьте её в корзину.</p>
            <Link href="/catalog" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-7 py-3.5 font-bold transition-colors duration-150 hover:bg-amaxi-500">Перейти в каталог</Link>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
            <ul className="space-y-3">
              {rows.map(({ p, qty }) => {
                const max = availableQty(p.id)
                return (
                  <li key={p.id} className="flex gap-4 rounded-card border border-paper-200 bg-paper-0 p-3 sm:p-4">
                    <Link href={`/product/${p.id}`} className="w-24 shrink-0 sm:w-32" aria-label={p.name}>
                      <ProductTile p={p} className="aspect-square rounded-field" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <span className="text-xs font-bold text-ink-600">{p.brand}</span>
                      <Link href={`/product/${p.id}`} className="font-bold leading-snug transition-colors duration-150 hover:text-ink-600">{p.name}</Link>
                      <span className="mt-0.5 text-xs text-ink-600">Арт. <span className="font-mono">{p.article}</span></span>
                      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
                        <div>
                          <QtyStepper value={qty} max={max} onChange={(n) => cart.setQty(p.id, n)} label={`Количество: ${p.name}`} />
                          <p className="num mt-1 text-[11px] text-ink-600">{qty >= max ? `Больше нет в наличии: ${max} шт.` : `Доступно: ${max} шт.`}</p>
                        </div>
                        <div className="text-right">
                          <p className="num text-xs text-ink-600">{fmtPrice(p.price)} × {qty}</p>
                          <p className="num text-xl font-bold tracking-tight">{fmtPrice(p.price * qty)}</p>
                        </div>
                      </div>
                    </div>
                    <button onClick={() => cart.remove(p.id)} aria-label={`Удалить: ${p.name}`} className="grid size-9 shrink-0 place-items-center rounded-field text-ink-600 transition-colors duration-150 hover:bg-red-50 hover:text-red-600"><IconTrash size={17} /></button>
                  </li>
                )
              })}
            </ul>

            <aside className="rounded-card border border-paper-200 bg-paper-0 p-5 lg:sticky lg:top-24" aria-label="Итог">
              <h2 className="text-lg font-bold">Итого</h2>
              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-ink-600">Позиций</dt><dd className="num font-semibold">{rows.length}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-600">Товаров</dt><dd className="num font-semibold" data-testid="cart-count">{cart.count} шт.</dd></div>
                <div className="flex items-end justify-between border-t border-paper-200 pt-3"><dt className="font-bold">Сумма</dt><dd className="num text-2xl font-bold tracking-tight" data-testid="cart-total">{fmtPrice(cart.total)}</dd></div>
              </dl>
              {cart.pending ? (
                <p className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-field bg-paper-100 text-sm font-semibold text-ink-600">Дождитесь загрузки товаров</p>
              ) : (
                <Link href="/checkout" data-testid="cart-checkout" className="mt-5 flex h-14 w-full items-center justify-center gap-2 rounded-field bg-amaxi-400 font-bold text-ink-950 transition-colors duration-150 hover:bg-amaxi-500">
                  Перейти к оформлению
                </Link>
              )}
              <p className="mt-3 rounded-field border border-amaxi-400/50 bg-amaxi-50 p-3 text-sm">
                Заявка будет демонстрационной: в магазин она не уйдёт, оплата не нужна, товар не резервируется.
              </p>
              <button onClick={cart.clear} className="mt-4 text-sm font-bold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">Очистить корзину</button>
            </aside>
          </div>
        )}
      </div>
    </div>
  )
}
