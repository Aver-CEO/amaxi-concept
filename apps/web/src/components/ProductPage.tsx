import { useState } from 'react'
import { AlertTriangle, ArrowRight, Headset, ShoppingCart } from 'lucide-react'
import { LOCATIONS, availableOf, availableQty, fmtPrice, getCategory, getProduct, getSub, stockOf, catalogUrl } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { PartArt, artFor } from './Parts'
import { Breadcrumbs, DemoNote, QtyStepper, StockBadge } from './Shop'

export default function ProductPage({ id, onLead }: { id: string; onLead: (prefill?: string) => void }) {
  const p = getProduct(id)
  const cart = useCart()
  const [want, setWant] = useState(1)

  if (!p)
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-2xl font-bold">Товар не найден</h1>
        <p className="mt-2 text-ink-600">Такого товара нет в тестовом каталоге.</p>
        <Link href="/catalog" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-6 py-3 font-bold">Перейти в каталог</Link>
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
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8">
          <figure className="lg:sticky lg:top-24 lg:self-start">
            <div className="art-tile aspect-[4/3] rounded-panel border border-paper-200">
              <PartArt name={artFor(p)} className="absolute inset-0 m-auto h-[78%] w-[78%]" />
            </div>
            <figcaption className="mt-2 text-xs text-ink-600">Схематичная иллюстрация типа детали, не фотография товара.</figcaption>
          </figure>

          <div className="rounded-panel border border-paper-200 bg-paper-0 p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-ink-600">{p.brand}</p>
              <StockBadge qty={avail} />
            </div>
            <h1 className="mt-1.5 text-[26px] font-bold leading-tight sm:text-[30px]">{p.name}</h1>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm">
              <dt className="text-ink-600">Артикул</dt><dd className="font-mono font-semibold">{p.article}</dd>
              <dt className="text-ink-600">OEM-номер</dt><dd className="font-mono font-semibold">{p.oem.join(', ')}</dd>
            </dl>

            <div className="mt-5 flex items-baseline gap-3 border-t border-paper-200 pt-5">
              <span className="num text-[40px] font-bold leading-none tracking-tight">{fmtPrice(p.price)}</span>
              <span className="rounded-md bg-amaxi-50 px-2 py-0.5 text-xs font-semibold ring-1 ring-amaxi-400/60">демо-цена</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <QtyStepper value={qty} max={remaining} onChange={setWant} />
              <button disabled={remaining === 0} onClick={() => { cart.add(p.id, qty); setWant(1) }} className="btn btn-primary flex-1 px-6 text-base sm:flex-none">
                <ShoppingCart size={18} /> {avail === 0 ? 'Нет в наличии' : remaining === 0 ? 'Весь остаток в корзине' : 'Добавить в корзину'}
              </button>
            </div>
            {inCart > 0 && (
              <p role="status" className="mt-3 flex flex-wrap items-center gap-x-3 text-sm">
                <span className="num font-semibold">В корзине: {inCart} шт. на {fmtPrice(inCart * p.price)}</span>
                <Link href="/cart" className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-ink-600">Перейти в корзину <ArrowRight size={14} /></Link>
              </p>
            )}

            <div className="mt-5 overflow-hidden rounded-card border border-paper-200">
              <table className="num w-full text-sm">
                <caption className="border-b border-paper-200 bg-paper-50 px-4 py-2.5 text-left text-[13px] font-semibold">Наличие по точкам</caption>
                <thead className="whitespace-nowrap text-left text-xs text-ink-600"><tr><th className="px-4 py-2 font-medium">Место</th><th className="px-2 py-2 text-right font-medium">Остаток</th><th className="px-2 py-2 text-right font-medium">В резерве</th><th className="px-4 py-2 text-right font-medium">Доступно</th></tr></thead>
                <tbody>
                  {LOCATIONS.map((loc) => {
                    const l = levels.find((x) => x.locationId === loc.id)
                    const a = l ? availableOf(l) : 0
                    return (
                      <tr key={loc.id} className="border-t border-paper-200">
                        <td className="px-4 py-2.5 font-medium">{loc.name}</td>
                        <td className="px-2 py-2.5 text-right">{l?.onHand ?? 0}</td>
                        <td className="px-2 py-2.5 text-right text-ink-600">{l?.reserved ?? 0}</td>
                        <td className={`px-4 py-2.5 text-right font-semibold ${a === 0 ? 'text-ink-400' : ''}`}>{a}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="border-t border-paper-200 px-4 py-2.5 text-xs text-ink-600">Тестовые остатки. Добавление в корзину не резервирует товар и не меняет остатки.</p>
            </div>

            <div className="mt-4 flex gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-sm">
              <AlertTriangle size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <b className="font-semibold">Требуется проверка применимости</b>
                <p className="mt-1 text-ink-600">Совместимость с конкретным автомобилем не установлена. Перед покупкой сверьте артикул по VIN со специалистом.</p>
                <button onClick={() => onLead(`${p.article} ${p.name}`)} className="mt-2 inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 hover:text-ink-600"><Headset size={15} /> Проверить у специалиста</button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8">
          <section className="overflow-hidden rounded-card border border-paper-200 bg-paper-0">
            <h2 className="border-b border-paper-200 px-5 py-4 text-lg font-bold">Характеристики</h2>
            <dl className="text-sm">
              {[...p.specs, ['Применимость', 'Требуется проверка'] as const].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-5 py-2.5 odd:bg-paper-50">
                  <dt className="text-ink-600">{k}</dt><dd className="num font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-card border border-paper-200 bg-paper-0 p-5">
            <h2 className="text-lg font-bold">Описание</h2>
            <p className="mt-3 max-w-[60ch] leading-relaxed text-ink-600">{p.description}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
