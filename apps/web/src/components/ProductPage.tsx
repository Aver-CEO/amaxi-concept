import { useState } from 'react'
import { AlertTriangle, ArrowRight, Headset, ShoppingCart } from 'lucide-react'
import { LOCATIONS, availableOf, availableQty, fmtPrice, getCategory, getProduct, getSub, stockOf, catalogUrl } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { PartArt } from './Parts'
import { Breadcrumbs, DemoNote, QtyStepper, StockBadge } from './Shop'

export default function ProductPage({ id, onLead }: { id: string; onLead: (prefill?: string) => void }) {
  const p = getProduct(id)
  const cart = useCart()
  const [want, setWant] = useState(1)

  if (!p)
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-2xl font-extrabold">Товар не найден</h1>
        <p className="mt-2 text-ink-600">Такого товара нет в тестовом каталоге.</p>
        <Link href="/catalog" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-6 py-3 font-extrabold">Перейти в каталог</Link>
      </div>
    )

  const cat = getCategory(p.category)
  const sub = getSub(p.category, p.sub)
  const levels = stockOf(p.id)
  const avail = availableQty(p.id)
  const inCart = cart.qtyOf(p.id)
  const remaining = Math.max(0, avail - inCart)
  const qty = remaining > 0 ? Math.min(Math.max(want, 1), remaining) : 0

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5">
          <Breadcrumbs items={[
            { label: 'Главная', href: '/' }, { label: 'Каталог', href: '/catalog' },
            { label: cat?.title ?? '', href: catalogUrl({ cat: p.category }) },
            { label: sub?.title ?? '', href: catalogUrl({ cat: p.category, sub: p.sub }) },
            { label: p.article },
          ]} />
        </div>
      </div>

      <div className="container-x mt-6">
        <DemoNote />
        <div className="mt-6 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <div className="relative aspect-[4/3] overflow-hidden rounded-panel bg-[radial-gradient(circle_at_50%_35%,#2c323c,#0d0f12_75%)]">
              <PartArt name={p.art} className="absolute inset-0 m-auto h-[88%] w-[88%] drop-shadow-[0_24px_30px_rgba(0,0,0,0.5)]" />
              <span className="absolute bottom-3 left-3 rounded-full bg-black/40 px-3 py-1 text-[11px] font-semibold text-ink-400 backdrop-blur">Иллюстрация, не фотография товара</span>
            </div>
          </div>

          <div>
            <p className="text-sm font-bold text-ink-600">{p.brand}</p>
            <h1 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">{p.name}</h1>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-ink-600">Артикул</dt><dd className="font-mono font-semibold">{p.article}</dd>
              <dt className="text-ink-600">OEM-номер</dt><dd className="font-mono font-semibold">{p.oem.join(', ')}</dd>
            </dl>

            <div className="mt-5 flex items-end gap-3">
              <span className="text-4xl font-extrabold tracking-tight">{fmtPrice(p.price)}</span>
              <span className="mb-1.5 rounded-full bg-ink-950 px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-amaxi-400">ДЕМО-ЦЕНА</span>
            </div>

            <div className="mt-5 overflow-hidden rounded-card border border-paper-200 bg-paper-0">
              <div className="flex items-center justify-between border-b border-paper-200 px-4 py-3"><b className="text-sm">Наличие</b><StockBadge qty={avail} /></div>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-ink-600"><tr><th className="px-4 py-2 font-semibold">Место</th><th className="px-2 py-2 font-semibold">Остаток</th><th className="px-2 py-2 font-semibold">В резерве</th><th className="px-4 py-2 text-right font-semibold">Доступно</th></tr></thead>
                <tbody>
                  {LOCATIONS.map((loc) => {
                    const l = levels.find((x) => x.locationId === loc.id)
                    return (
                      <tr key={loc.id} className="border-t border-paper-200">
                        <td className="px-4 py-2.5 font-semibold">{loc.name}</td>
                        <td className="px-2 py-2.5 font-mono">{l?.onHand ?? 0}</td>
                        <td className="px-2 py-2.5 font-mono text-ink-600">{l?.reserved ?? 0}</td>
                        <td className="px-4 py-2.5 text-right font-mono font-bold">{l ? availableOf(l) : 0}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="border-t border-paper-200 px-4 py-2.5 text-xs text-ink-600">Тестовые остатки. Добавление в корзину не резервирует товар и не меняет остатки.</p>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <QtyStepper value={qty} max={remaining} onChange={setWant} />
              <button disabled={remaining === 0} onClick={() => { cart.add(p.id, qty); setWant(1) }}
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-field bg-amaxi-400 px-6 font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.98] disabled:bg-paper-200 disabled:text-ink-600 disabled:active:scale-100 sm:flex-none">
                <ShoppingCart size={18} /> {avail === 0 ? 'Нет в наличии' : remaining === 0 ? 'Весь остаток в корзине' : 'Добавить в корзину'}
              </button>
            </div>
            {inCart > 0 && (
              <p role="status" className="mt-3 flex flex-wrap items-center gap-x-3 text-sm">
                <span className="font-semibold">В корзине: {inCart} шт. на {fmtPrice(inCart * p.price)}</span>
                <Link href="/cart" className="inline-flex items-center gap-1 font-bold underline underline-offset-4 hover:text-ink-600">Перейти в корзину <ArrowRight size={14} /></Link>
              </p>
            )}

            <div className="mt-5 flex gap-3 rounded-field border border-amber-300 bg-amber-50 p-4 text-sm">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <b>Требуется проверка применимости</b>
                <p className="mt-1 text-ink-600">Совместимость с конкретным автомобилем не установлена. Перед покупкой сверьте артикул по VIN со специалистом.</p>
                <button onClick={() => onLead(`${p.article} ${p.name}`)} className="mt-2 inline-flex items-center gap-1.5 font-bold underline underline-offset-4 hover:text-ink-600"><Headset size={15} /> Проверить у специалиста</button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <section className="rounded-card border border-paper-200 bg-paper-0 p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">Характеристики</h2>
            <dl className="mt-3 divide-y divide-paper-200 text-sm">
              {p.specs.map(([k, v]) => (<div key={k} className="grid grid-cols-2 gap-4 py-2.5"><dt className="text-ink-600">{k}</dt><dd className="font-semibold">{v}</dd></div>))}
              <div className="grid grid-cols-2 gap-4 py-2.5"><dt className="text-ink-600">Применимость</dt><dd className="font-semibold">Требуется проверка</dd></div>
            </dl>
          </section>
          <section className="rounded-card border border-paper-200 bg-paper-0 p-5 sm:p-6">
            <h2 className="text-lg font-extrabold">Описание</h2>
            <p className="mt-3 leading-relaxed text-ink-600">{p.description}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
