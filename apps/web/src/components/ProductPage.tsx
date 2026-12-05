import { useEffect, useState } from 'react'
import { IconAlert, IconSpinner } from './icons'
import { LOCATIONS, availableOf, availableQty, fmtPrice, getCategory, getProduct, getSub, stockOf, catalogUrl } from '../lib/catalog'
import { useCart } from '../lib/cart'
import { Link } from '../lib/route'
import { isApiCatalog } from '../catalog/mode'
import { remoteCatalog, useRemoteVersion } from '../catalog/remote'
import { PartArt, artFor } from './Parts'
import { Breadcrumbs, QtyStepper, StockBadge } from './Shop'

export default function ProductPage({ id, onLead }: { id: string; onLead: (prefill?: string) => void }) {
  useRemoteVersion()
  // серверный каталог: полная карточка (описание, OEM, характеристики, наличие по местам) догружается отдельно
  useEffect(() => { if (isApiCatalog) void remoteCatalog.ensureDetail(id) }, [id])
  const p = getProduct(id)
  const cart = useCart()
  const [want, setWant] = useState(1)

  if (isApiCatalog && !remoteCatalog.hasDetail(id) && !remoteCatalog.isMissing(id)) {
    const failed = remoteCatalog.status(id) === 'error'
    return (
      <div className="container-x py-24 text-center" data-testid={failed ? 'product-error' : 'product-loading'}>
        {failed ? (
          <>
            <h1 className="text-2xl font-bold">Не удалось загрузить товар</h1>
            <p className="mt-2 text-ink-600">Нет связи с сервером каталога. Проверьте подключение и повторите.</p>
            <button onClick={() => void remoteCatalog.ensureDetail(id)} className="btn btn-dark mt-6">Повторить</button>
          </>
        ) : (
          <p role="status" className="inline-flex items-center gap-2 text-ink-600"><IconSpinner size={18} className="motion-safe:animate-spin" /> Загружаем товар…</p>
        )}
      </div>
    )
  }

  if (!p)
    return (
      <div className="container-x py-24 text-center">
        <h1 className="text-2xl font-bold">Товар не найден</h1>
        <p className="mt-2 text-ink-600">Такого товара нет в каталоге. Возможно, ссылка устарела.</p>
        <Link href="/catalog" className="mt-6 inline-flex rounded-field bg-amaxi-400 px-6 py-3 font-bold transition-colors duration-150 hover:bg-amaxi-500">Перейти в каталог</Link>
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
            ...(sub ? [{ label: sub.title, href: catalogUrl({ cat: p.category, sub: p.sub }) }] : []),
            { label: p.article },
          ]} />
        </div>
      </div>

      <div className="container-x mt-6">
        <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-8">
          <figure className="lg:sticky lg:top-24 lg:self-start">
            <div className="art-tile aspect-[4/3] rounded-panel border border-paper-200">
              <PartArt name={artFor(p)} className="absolute inset-0 m-auto h-[78%] w-[78%]" />
            </div>
          </figure>

          <div className="rounded-panel border border-paper-200 bg-paper-0 p-5 sm:p-6">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-sm font-semibold text-ink-600">{p.brand}</p>
              <StockBadge qty={avail} />
            </div>
            <h1 className="mt-1.5 text-[26px] font-bold leading-tight sm:text-[30px]">{p.name}</h1>
            <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1.5 text-sm">
              <dt className="text-ink-600">Артикул</dt><dd className="font-mono font-semibold">{p.article}</dd>
              <dt className="text-ink-600">OEM-номер</dt><dd className={`font-semibold ${p.oem.length ? 'font-mono' : ''}`}>{p.oem.length ? p.oem.join(', ') : 'нет'}</dd>
            </dl>

            <div className="mt-5 flex items-baseline gap-3 border-t border-paper-200 pt-5">
              <span className="num text-[40px] font-bold leading-none tracking-tight">{fmtPrice(p.price)}</span>
              <span className="rounded-[4px] bg-amaxi-50 px-2 py-0.5 text-xs font-semibold ring-1 ring-amaxi-400/60">демо-цена</span>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <QtyStepper value={qty} max={remaining} onChange={setWant} />
              <button disabled={remaining === 0} onClick={() => { cart.add(p.id, qty); setWant(1) }} className="btn btn-primary flex-1 px-6 text-base sm:flex-none">
                {avail === 0 ? 'Нет в наличии' : remaining === 0 ? 'Весь остаток в корзине' : 'Добавить в корзину'}
              </button>
            </div>
            {inCart > 0 && (
              <p role="status" className="mt-3 flex flex-wrap items-center gap-x-3 text-sm">
                <span className="num font-semibold">В корзине: {inCart} шт. на {fmtPrice(inCart * p.price)}</span>
                <Link href="/cart" className="font-semibold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">Перейти в корзину</Link>
              </p>
            )}

            <div className="mt-5 overflow-x-auto rounded-card border border-paper-200">
              <table className="w-full text-[13px] sm:text-sm">
                <caption className="border-b border-paper-200 bg-paper-50 px-3 py-2.5 sm:px-4 text-left text-[13px] font-semibold">Наличие по точкам</caption>
                {/* серверный каталог отдаёт только доступное количество: физический остаток и резерв считаются служебными данными */}
                <thead className="whitespace-nowrap text-left text-xs text-ink-600"><tr><th className="px-2.5 py-2 font-medium sm:px-4">Место</th>{!isApiCatalog && <><th className="px-1.5 py-2 text-right font-medium sm:px-2">Остаток</th><th className="px-1.5 py-2 text-right font-medium sm:px-2">Резерв</th></>}<th className="px-2.5 py-2 text-right font-medium sm:px-4">Доступно</th></tr></thead>
                <tbody>
                  {LOCATIONS.map((loc) => {
                    const l = levels.find((x) => x.locationId === loc.id)
                    const a = l ? availableOf(l) : 0
                    return (
                      <tr key={loc.id} className="border-t border-paper-200">
                        <td className="px-2.5 py-2.5 font-medium sm:px-4">{loc.name}</td>
                        {!isApiCatalog && <>
                          <td className="num px-1.5 py-2.5 text-right sm:px-2">{l?.onHand ?? 0}</td>
                          <td className="num px-1.5 py-2.5 text-right text-ink-600 sm:px-2">{l?.reserved ?? 0}</td>
                        </>}
                        <td className={`num px-2.5 py-2.5 text-right font-semibold sm:px-4 ${a === 0 ? 'text-ink-500' : ''}`}>{a}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <p className="border-t border-paper-200 px-4 py-2.5 text-xs text-ink-600">Цена и остатки демонстрационные. Корзина не резервирует товар.</p>
            </div>

            <div className="mt-4 flex gap-3 rounded-card border border-amber-300 bg-amber-50 p-4 text-sm">
              <IconAlert size={19} className="mt-0.5 shrink-0 text-amber-700" />
              <div>
                <b className="font-semibold">Требуется проверка применимости</b>
                <p className="mt-1 text-ink-600">Совместимость с конкретным автомобилем не установлена. Перед покупкой сверьте артикул по VIN со специалистом.</p>
                <button onClick={() => onLead(`${p.article} ${p.name}`)} className="mt-2 font-semibold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">Проверить у специалиста</button>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-start lg:gap-8">
          <section className="overflow-hidden rounded-card border border-paper-200 bg-paper-0">
            <h2 className="border-b border-paper-200 px-5 py-4 text-lg font-bold">Характеристики</h2>
            <dl className="text-sm">
              {[...p.specs, ['Применимость', 'Требуется проверка'] as const].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 px-5 py-2.5 odd:bg-paper-50">
                  <dt className="text-ink-600">{k}</dt><dd className="font-medium">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-card border border-paper-200 bg-paper-0 p-5">
            <h2 className="text-lg font-bold">Описание</h2>
            <p className="mt-3 max-w-[37.5em] leading-relaxed text-ink-600">{p.description}</p>
          </section>
        </div>
      </div>
    </div>
  )
}
