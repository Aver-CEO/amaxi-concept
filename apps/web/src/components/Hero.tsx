import { useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import HeroVisual from './HeroScene'
import { IconAlert, IconClock, IconPhone, IconPin, IconSearch, IconSpinner } from './icons'
import { runSearch, type SearchMode, type SearchOutcome } from '../lib/search'
import { CONTACTS } from '../data/content'
import { Link, navigate } from '../lib/route'
import { type Product } from '../data/products'
import { getProducts } from '../lib/store'
import { availableQty, catalogUrl, fmtPrice, matchesQuery } from '../lib/catalog'
import { isApiCatalog } from '../catalog/mode'
import { catalogApi, describeError } from '../catalog/api'
import { toProduct } from '../catalog/mapping'
import { remoteCatalog } from '../catalog/remote'

type Out =
  | SearchOutcome
  | { status: 'catalog'; query: string; results: Product[]; total: number }
  | { status: 'loading'; query: string }
  | { status: 'error'; query: string; message: string }

/** Сколько товаров показывать под поиском первого экрана. */
const PREVIEW = 4

type Props = { onLead: (prefill?: string) => void }
type Route = 'article' | 'car' | 'vin'

const ROUTES: { id: Route; title: string; sub: string }[] = [
  { id: 'article', title: 'Артикул', sub: 'Артикул, OEM-номер или название' },
  { id: 'car', title: 'Автомобиль', sub: 'Марка, модель, год' },
  { id: 'vin', title: 'VIN', sub: 'Проверим со специалистом' },
]

const EXAMPLE: Record<'article' | 'vin', string> = { article: 'TST-FLT-OIL-A1', vin: 'XTA210700A0000001' }

function Result({ out, onLead }: { out: Out; onLead: Props['onLead'] }) {
  if (out.status === 'loading')
    return (
      <p role="status" className="mt-3 flex items-center gap-2 rounded-field border border-paper-200 p-3 text-sm text-ink-600 sm:p-4">
        <IconSpinner size={16} className="motion-safe:animate-spin" /> Ищем «{out.query}» в каталоге…
      </p>
    )
  if (out.status === 'error')
    return (
      <div role="alert" className="mt-3 rounded-field bg-red-50 p-3 text-sm text-red-800 sm:p-4">
        <p className="flex gap-2"><IconAlert size={18} className="mt-0.5 shrink-0" /> {out.message}</p>
        <button onClick={() => onLead(out.query)} className="btn btn-outline mt-3 h-10 bg-paper-0 text-sm text-ink-950">Спросить специалиста</button>
      </div>
    )
  if (out.status === 'catalog')
    return (
      <div role="status" className="mt-3 rounded-field border border-paper-200 p-3 sm:p-4">
        {out.total === 0 ? (
          <>
            <p className="font-semibold">Ничего не найдено по «{out.query}»</p>
            <p className="mt-1 text-sm text-ink-600">Такого артикула или названия нет в каталоге. Проверьте номер или спросите специалиста.</p>
            <button onClick={() => onLead(out.query)} className="btn btn-outline mt-3 h-10 text-sm">Спросить специалиста</button>
          </>
        ) : (
          <>
            <p className="mb-2 text-sm text-ink-600">Найдено в демо-каталоге: <b className="num text-ink-950">{out.total}</b></p>
            <ul className="divide-y divide-paper-200">
              {out.results.map((p) => (
                <li key={p.id}>
                  <Link href={`/product/${p.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-field px-2 py-2.5 text-sm transition-colors duration-150 hover:bg-paper-50">
                    <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span><span className="font-mono text-xs text-ink-600">{p.article}</span></span>
                    <span className="shrink-0 text-right"><span className="num block font-bold">{fmtPrice(p.price)}</span><span className="text-xs text-ink-600">{availableQty(p.id) > 0 ? 'в наличии' : 'нет в наличии'}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
            <button onClick={() => navigate(catalogUrl({ q: out.query }))} className="btn btn-dark mt-3 h-10 text-sm">Все результаты: {out.total}</button>
          </>
        )}
      </div>
    )
  if (out.status === 'invalid')
    return (
      <div role="alert" className="mt-3 flex gap-3 rounded-field bg-red-50 p-3 text-sm text-red-800">
        <IconAlert size={18} className="mt-0.5 shrink-0" /> {out.message}
      </div>
    )
  if (out.status === 'not-connected')
    return (
      <div role="status" className="mt-3 rounded-field bg-amaxi-50 p-3 text-sm">
        {out.message}
      </div>
    )
  return (
    // VIN распознан: подбор по VIN выполняет специалист, предлагаем передать номер.
    <motion.div role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="mt-3 flex flex-col gap-3 rounded-field border border-paper-200 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0">
          <p className="text-sm text-ink-600">{out.kind === 'vin' ? 'VIN распознан' : 'Номер распознан'}</p>
          <p className="truncate font-mono font-semibold">{out.query}</p>
          <p className="mt-1 text-[13px] text-ink-600">Специалист подберёт детали по VIN и проверит совместимость.</p>
        </div>
      </div>
      <button onClick={() => onLead(out.query)} className="btn btn-dark h-10 shrink-0 text-sm">
        Передать специалисту
      </button>
    </motion.div>
  )
}

function SearchPanel({ onLead }: Props) {
  const [route, setRoute] = useState<Route>('article')
  // Поиск работает по демо-каталогу; режим внешнего источника на сайте не показываем.
  const mode: SearchMode = 'demo'
  const [value, setValue] = useState('')
  const [out, setOut] = useState<Out | null>(null)

  const seq = useRef(0) // номер последнего запроса: ответы на устаревшие запросы отбрасываются

  const pickRoute = (r: Route) => { seq.current += 1; setRoute(r); setOut(null); setValue('') }
  const search = (v: string) => {
    const n = ++seq.current
    if (route === 'vin') { setOut(runSearch(v, mode)); return }
    const q = v.trim()
    if (q.length < 2) { setOut({ status: 'invalid', message: 'Введите артикул, OEM-номер или название (минимум 2 символа).' }); return }
    if (!isApiCatalog) {
      const all = getProducts().filter((p) => matchesQuery(p, q))
      setOut({ status: 'catalog', query: q, results: all.slice(0, PREVIEW), total: all.length })
      return
    }
    setOut({ status: 'loading', query: q })
    catalogApi.products({ q, pageSize: PREVIEW })
      .then((page) => {
        if (n !== seq.current) return
        remoteCatalog.prime(page.items) // наличие и карточки найденных товаров доступны сразу
        setOut({ status: 'catalog', query: q, results: page.items.map(toProduct), total: page.total })
      })
      .catch((e: unknown) => { if (n === seq.current) setOut({ status: 'error', query: q, message: describeError(e) }) })
  }
  const submit = (e: FormEvent) => { e.preventDefault(); search(value) }
  // Вкладки по шаблону ARIA: стрелки переключают режим, Home/End к крайним, фокус следует за выбором.
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const ids = ROUTES.map((r) => r.id)
    const i = ids.indexOf(route)
    const next = e.key === 'ArrowRight' ? ids[(i + 1) % ids.length] : e.key === 'ArrowLeft' ? ids[(i - 1 + ids.length) % ids.length]
      : e.key === 'Home' ? ids[0] : e.key === 'End' ? ids[ids.length - 1] : null
    if (!next) return
    e.preventDefault()
    pickRoute(next)
    document.getElementById(`route-tab-${next}`)?.focus()
  }
  const isVin = route === 'vin'

  return (
    <div className="rounded-panel bg-paper-0 p-2 text-ink-950 sm:p-2.5">
      <div role="tablist" aria-label="Способ подбора" className="grid grid-cols-3 gap-1 rounded-field bg-paper-50 p-1">
        {ROUTES.map(({ id, title, sub }) => {
          const on = route === id
          return (
            <button key={id} id={`route-tab-${id}`} role="tab" aria-selected={on} aria-controls="route-panel" tabIndex={on ? 0 : -1}
              onClick={() => pickRoute(id)} onKeyDown={onTabKey} title={sub}
              className={`relative flex min-h-11 items-center justify-center gap-2 rounded-[6px] px-2 py-2.5 md:min-h-0 text-[13px] font-semibold transition-colors duration-150 sm:text-sm ${on ? 'text-ink-950' : 'text-ink-600 hover:text-ink-950'}`}>
              {on && <motion.span layoutId="route-pill" className="absolute inset-0 rounded-[6px] border border-paper-200 bg-paper-0" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <span className="relative">{title}</span>
            </button>
          )
        })}
      </div>

      <div className="p-2 pt-3 sm:p-3">
        {/* Смена режима: старое содержимое уходит вверх, новое приходит снизу; высота панели подстраивается. */}
        <AnimatePresence mode="wait" initial={false}>
        <motion.div key={route} id="route-panel" role="tabpanel" aria-labelledby={`route-tab-${route}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
        {route === 'car' ? (
          <div className="flex flex-col gap-3 rounded-field border border-dashed border-paper-200 p-4 text-sm text-ink-600 sm:flex-row sm:items-center sm:justify-between">
            Марку, модель и год выберите в блоке подбора ниже.
            <a href="#vehicle" className="btn btn-dark h-10 text-sm">К подбору</a>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="q" className="sr-only">{isVin ? 'VIN' : 'Артикул'}</label>
              <div className="relative flex-1">
                <IconSearch size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
                <input id="q" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false}
                  placeholder={isVin ? 'VIN, 17 символов' : 'Артикул, OEM или название'}
                  className={`field h-14 pl-12 text-[17px] placeholder:font-sans placeholder:text-base ${isVin ? 'font-mono' : ''}`} />
              </div>
              <button type="submit" className="btn btn-primary h-14 px-8 text-base">Найти</button>
            </form>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-ink-600">
              <span className="flex items-center gap-2">
                Например:
                <button type="button" onClick={() => { const v = EXAMPLE[isVin ? 'vin' : 'article']; setValue(v); search(v) }}
                  className="rounded-[4px] border border-paper-200 px-2.5 py-1 font-mono text-ink-950 transition-colors duration-150 hover:border-ink-950">
                  {EXAMPLE[isVin ? 'vin' : 'article']}
                </button>
              </span>
            </div>
            {out && <Result out={out} onLead={onLead} />}
          </>
        )}

        {isVin && !out && (
          <button onClick={() => onLead()} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">
            Не получается? Напишите специалисту
          </button>
        )}
        </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

export default function Hero({ onLead }: Props) {
  return (
    <section id="top" className="hero-bmw relative isolate overflow-hidden bg-[#191b1d] text-white">
      <div className="container-x relative z-10 pb-5 pt-12 sm:pt-16 lg:pb-24 lg:pt-20">
        <div className="max-w-[880px] lg:max-w-[min(620px,46%)]">
          <h1 className="max-w-[16em] text-display font-bold">Подберём запчасти для вашего автомобиля</h1>
          <p className="mt-4 max-w-[36em] text-base leading-relaxed text-ink-400 sm:text-lg">
            Ищите по артикулу, марке автомобиля или VIN. Если сомневаетесь в подборе, его проверит специалист магазина.
          </p>
          <div className="mt-7 lg:max-w-[560px]"><SearchPanel onLead={onLead} /></div>
          <ul className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 text-sm text-ink-400" aria-label="Магазин AMAXI">
            <li className="inline-flex items-center gap-2"><IconPin size={16} className="text-amaxi-400" /> {CONTACTS.address}</li>
            <li className="inline-flex items-center gap-2"><IconClock size={16} className="text-amaxi-400" /> {CONTACTS.hours}</li>
            <li><a href={CONTACTS.phoneHref} className="inline-flex items-center gap-2 font-semibold text-white transition-colors duration-150 hover:text-amaxi-400"><IconPhone size={16} className="text-amaxi-400" /> <span className="num">{CONTACTS.phoneDisplay}</span></a></li>
            <li className="sm:ml-auto"><Link href="/catalog" className="font-semibold text-white underline underline-offset-4 transition-colors duration-150 hover:text-amaxi-400">Открыть каталог</Link></li>
          </ul>
        </div>
      </div>
      <HeroVisual />
      <p className="container-x relative z-10 pb-3 text-[10px] text-white/45">
        Автомобильная модель: <a className="underline underline-offset-2 hover:text-white/75" href="https://sketchfab.com/3d-models/5142078aebec406688e19401985050ec" target="_blank" rel="noreferrer">BMW X3 2020, tonielpro520</a> · <a className="underline underline-offset-2 hover:text-white/75" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
      </p>
    </section>
  )
}
