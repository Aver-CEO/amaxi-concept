import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { Search, Car, ScanLine, Headset, AlertTriangle, PlugZap, FlaskConical, Phone, ArrowDown } from 'lucide-react'
import { runSearch, type SearchMode, type SearchOutcome } from '../lib/search'
import { CONTACTS } from '../data/content'
import { DemoBadge } from './ui'
import { PartArt } from './Parts'
import { Link, navigate } from '../lib/route'
import { type Product } from '../data/products'
import { getProducts } from '../lib/store'
import { availableQty, catalogUrl, fmtPrice, matchesQuery } from '../lib/catalog'

type Out = SearchOutcome | { status: 'catalog'; query: string; results: Product[]; total: number }

type Props = { onLead: (prefill?: string) => void }
type Route = 'article' | 'car' | 'vin'

const ROUTES: { id: Route; icon: typeof Search; title: string; sub: string }[] = [
  { id: 'article', icon: Search, title: 'По артикулу', sub: 'Артикул, OEM, название' },
  { id: 'car', icon: Car, title: 'По автомобилю', sub: 'Марка, модель, год' },
  { id: 'vin', icon: ScanLine, title: 'По VIN', sub: 'Проверим со специалистом' },
]

const EXAMPLE: Record<'article' | 'vin', string> = { article: 'TST-FLT-OIL-A1', vin: 'XTA210700A0000001' }

function Result({ out, onLead }: { out: Out; onLead: Props['onLead'] }) {
  if (out.status === 'catalog')
    return (
      <div role="status" className="mt-4 rounded-field border border-ink-800 bg-ink-950/60 p-4">
        {out.total === 0 ? (
          <>
            <p className="font-bold text-white">Ничего не найдено по «{out.query}»</p>
            <p className="mt-1 text-sm text-ink-400">В тестовом каталоге нет такого артикула или названия. Проверьте номер или спросите специалиста.</p>
            <button onClick={() => onLead(out.query)} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20"><Headset size={16} /> Спросить специалиста</button>
          </>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink-400">Найдено в тестовом каталоге: <b className="text-white">{out.total}</b></p>
            <ul className="divide-y divide-ink-800 rounded-lg border border-ink-800">
              {out.results.map((p) => (
                <li key={p.id}>
                  <Link href={`/product/${p.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm transition hover:bg-white/5">
                    <span className="min-w-0"><span className="block truncate font-semibold text-white">{p.name}</span><span className="font-mono text-xs text-ink-400">{p.article}</span></span>
                    <span className="shrink-0 text-right"><span className="block font-bold text-white">{fmtPrice(p.price)}</span><span className="text-xs text-ink-400">{availableQty(p.id) > 0 ? 'в наличии' : 'нет в наличии'}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
            <button onClick={() => navigate(catalogUrl({ q: out.query }))} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amaxi-400 px-4 py-2 text-sm font-extrabold text-ink-950 transition hover:bg-amaxi-500">Все результаты ({out.total})</button>
          </>
        )}
      </div>
    )
  if (out.status === 'invalid')
    return (
      <div role="alert" className="mt-4 flex gap-3 rounded-field bg-red-500/10 p-4 text-sm text-red-200">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {out.message}
      </div>
    )
  if (out.status === 'not-connected')
    return (
      <div role="status" className="mt-4 flex gap-3 rounded-field bg-amaxi-400/10 p-4 text-sm text-amaxi-400">
        <PlugZap size={18} className="mt-0.5 shrink-0" /> {out.message}
      </div>
    )
  return (
    <motion.div role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-field border border-ink-800 bg-ink-950/60 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <DemoBadge dark>ОБРАЗЕЦ ВЫДАЧИ</DemoBadge>
        <span className="text-ink-400">{out.kind === 'vin' ? 'Распознан VIN:' : 'Распознан артикул:'}</span>
        <span className="font-mono font-semibold text-white">{out.query}</span>
      </div>
      <div className="divide-y divide-ink-800 rounded-lg border border-ink-800 text-sm">
        {['Предложение 1', 'Предложение 2', 'Аналог'].map((r) => (
          <div key={r} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 text-ink-400 sm:grid-cols-[1fr_90px_90px]">
            <span>{r} <span className="text-ink-600">· бренд, срок</span></span>
            <span className="hidden font-mono sm:block">— ₽</span>
            <span className="text-right font-mono">нал.: —</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-400">
        Макет структуры: цены, остатки и сроки не показываются, реальных данных нет.
        {out.kind === 'vin' ? ' По VIN надёжнее всего подбор со специалистом.' : ''}
      </p>
      <button onClick={() => onLead(out.query)} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-white/10 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/20">
        <Headset size={16} /> Проверить у специалиста
      </button>
    </motion.div>
  )
}

function SearchPanel({ onLead }: Props) {
  const [route, setRoute] = useState<Route>('article')
  const [mode, setMode] = useState<SearchMode>('demo')
  const [value, setValue] = useState('')
  const [out, setOut] = useState<Out | null>(null)

  const pickRoute = (r: Route) => {
    setRoute(r); setOut(null); setValue('')
    if (r === 'car') document.getElementById('vehicle')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const search = (v: string): Out => {
    if (route === 'vin') return runSearch(v, mode)
    const q = v.trim()
    if (q.length < 2) return { status: 'invalid', message: 'Введите артикул, OEM-номер или название (минимум 2 символа).' }
    if (mode === 'abcp') return { status: 'not-connected', message: 'Интеграция с ABCP не подключена. Поиск по реальному каталогу и остаткам магазина появится только после подключения.' }
    const all = getProducts().filter((p) => matchesQuery(p, q))
    return { status: 'catalog', query: q, results: all.slice(0, 4), total: all.length }
  }
  const submit = (e: FormEvent) => { e.preventDefault(); setOut(search(value)) }
  const isVin = route === 'vin'

  return (
    <div className="rounded-panel border border-white/10 bg-ink-900/70 p-4 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.8)] backdrop-blur-md sm:p-6">
      <div role="tablist" aria-label="Способ подбора" className="grid grid-cols-3 gap-2">
        {ROUTES.map(({ id, icon: Icon, title, sub }) => {
          const on = route === id
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => pickRoute(id)}
              className={`group flex flex-col items-start gap-1 rounded-field border px-2.5 py-3 text-left transition sm:px-4 ${on ? 'border-amaxi-400 bg-amaxi-400 text-ink-950' : 'border-white/10 bg-white/[0.03] text-white hover:border-white/30 hover:bg-white/[0.07]'}`}>
              <Icon size={20} className={on ? '' : 'text-amaxi-400'} />
              <span className="text-xs font-extrabold leading-tight min-[400px]:text-[13px] sm:text-sm">{title}</span>
              <span className={`hidden text-xs leading-snug sm:block ${on ? 'text-ink-950/70' : 'text-ink-400'}`}>{sub}</span>
            </button>
          )
        })}
      </div>

      {route === 'car' ? (
        <div className="mt-4 rounded-field border border-dashed border-white/15 p-5 text-sm text-ink-400">
          Выберите марку, модель и год ниже.
          <a href="#vehicle" className="ml-2 inline-flex items-center gap-1.5 font-bold text-amaxi-400 hover:underline"><ArrowDown size={14} /> К подбору</a>
        </div>
      ) : (
        <>
          <form onSubmit={submit} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="q" className="sr-only">{isVin ? 'VIN' : 'Артикул'}</label>
            <div className="relative flex-1">
              <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
              <input id="q" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false}
                placeholder={isVin ? 'VIN, 17 символов' : 'Артикул, OEM или название'}
                className="h-14 w-full rounded-field border border-white/10 bg-ink-950 pl-12 pr-4 font-mono text-base text-white outline-none transition placeholder:font-sans placeholder:text-ink-400 focus:border-amaxi-400 focus:ring-4 focus:ring-amaxi-400/15" />
            </div>
            <button type="submit" className="h-14 rounded-field bg-amaxi-400 px-8 font-extrabold text-ink-950 transition hover:bg-amaxi-500 active:scale-[0.98]">Найти</button>
          </form>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-ink-400">
            <span className="flex items-center gap-2">
              Пример:
              <button type="button" onClick={() => { const v = EXAMPLE[isVin ? 'vin' : 'article']; setValue(v); setOut(search(v)) }}
                className="rounded-full border border-white/10 px-3 py-1 font-mono transition hover:border-amaxi-400 hover:text-white">
                {EXAMPLE[isVin ? 'vin' : 'article']}
              </button>
            </span>
            <span role="group" aria-label="Источник данных" className="inline-flex rounded-lg bg-ink-950 p-0.5 font-bold">
              <button type="button" aria-pressed={mode === 'demo'} onClick={() => { setMode('demo'); setOut(null) }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition ${mode === 'demo' ? 'bg-white/10 text-white' : 'hover:text-white'}`}>
                <FlaskConical size={13} /> Демо
              </button>
              <button type="button" aria-pressed={mode === 'abcp'} onClick={() => { setMode('abcp'); setOut(null) }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 transition ${mode === 'abcp' ? 'bg-white/10 text-white' : 'hover:text-white'}`}>
                <PlugZap size={13} /> ABCP · не подключён
              </button>
            </span>
          </div>
          {out && <Result out={out} onLead={onLead} />}
        </>
      )}

      {isVin && !out && (
        <button onClick={() => onLead()} className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amaxi-400 hover:underline">
          <Headset size={16} /> Не получается — написать специалисту
        </button>
      )}
    </div>
  )
}

function HeroArt() {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]" aria-hidden>
      <div className="absolute inset-[6%] rounded-full bg-amaxi-400/20 blur-3xl" />
      <div className="absolute inset-[10%] rounded-full border border-white/10" />
      <div className="absolute inset-[22%] rounded-full border border-dashed border-white/10" />
      <motion.div className="absolute inset-[4%]" initial={{ opacity: 0, scale: 0.92, rotate: -6 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
        <PartArt name="brake" className="h-full w-full drop-shadow-[0_30px_40px_rgba(0,0,0,0.6)]" />
      </motion.div>
      <motion.div className="absolute -left-2 bottom-[6%] w-[34%] rounded-2xl border border-white/10 bg-ink-900/80 p-2 shadow-2xl backdrop-blur"
        animate={{ y: [0, -10, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
        <PartArt name="filter" className="w-full" />
      </motion.div>
      <motion.div className="absolute -right-2 top-[2%] w-[36%] rounded-2xl border border-white/10 bg-ink-900/80 p-2 shadow-2xl backdrop-blur"
        animate={{ y: [0, 10, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}>
        <PartArt name="battery" className="w-full" />
      </motion.div>
    </div>
  )
}

export default function Hero({ onLead }: Props) {
  return (
    <section id="top" className="relative overflow-hidden bg-ink-950 text-white">
      <div className="hero-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute -left-32 top-0 size-[420px] rounded-full bg-amaxi-400/10 blur-3xl" aria-hidden />
      <div className="container-x relative grid gap-10 pb-28 pt-10 sm:pt-14 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12 lg:pb-32 lg:pt-16">
        <motion.div initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          <h1 className="max-w-xl text-[clamp(1.85rem,3.6vw,2.9rem)] font-extrabold leading-[1.12] tracking-tight">
            Подберём запчасти для вашего автомобиля
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-ink-400 sm:text-lg">
            Найдите деталь по артикулу, марке автомобиля или VIN. Если сомневаетесь — специалист проверит подбор.
          </p>
          <div className="mt-7"><SearchPanel onLead={onLead} /></div>
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <button onClick={() => onLead()} className="inline-flex items-center gap-2 font-bold text-white transition hover:text-amaxi-400">
              <Headset size={18} className="text-amaxi-400" /> Обратиться к специалисту
            </button>
            <a href={CONTACTS.phoneHref} className="inline-flex items-center gap-2 font-bold text-white transition hover:text-amaxi-400">
              <Phone size={18} className="text-amaxi-400" /> {CONTACTS.phoneDisplay}
            </a>
          </div>
        </motion.div>
        <div className="hidden lg:block"><HeroArt /></div>
      </div>
    </section>
  )
}
