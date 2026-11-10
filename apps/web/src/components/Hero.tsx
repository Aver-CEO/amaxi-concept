import { useRef, useState, type FormEvent, type PointerEvent } from 'react'
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { BrakeAssembly, HeroBackdrop } from './HeroScene'
import { Search, Car, ScanLine, Headset, AlertTriangle, PlugZap, FlaskConical, Phone, ArrowDown, ArrowRight } from 'lucide-react'
import { runSearch, type SearchMode, type SearchOutcome } from '../lib/search'
import { CONTACTS } from '../data/content'
import { DemoBadge } from './ui'
import { Link, navigate } from '../lib/route'
import { type Product } from '../data/products'
import { getProducts } from '../lib/store'
import { availableQty, catalogUrl, fmtPrice, matchesQuery } from '../lib/catalog'

type Out = SearchOutcome | { status: 'catalog'; query: string; results: Product[]; total: number }

type Props = { onLead: (prefill?: string) => void }
type Route = 'article' | 'car' | 'vin'

const ROUTES: { id: Route; icon: typeof Search; title: string; sub: string }[] = [
  { id: 'article', icon: Search, title: 'Артикул', sub: 'Артикул, OEM-номер или название' },
  { id: 'car', icon: Car, title: 'Автомобиль', sub: 'Марка, модель, год' },
  { id: 'vin', icon: ScanLine, title: 'VIN', sub: 'Проверим со специалистом' },
]

const EXAMPLE: Record<'article' | 'vin', string> = { article: 'TST-FLT-OIL-A1', vin: 'XTA210700A0000001' }

function Result({ out, onLead }: { out: Out; onLead: Props['onLead'] }) {
  if (out.status === 'catalog')
    return (
      <div role="status" className="mt-3 rounded-field border border-paper-200 p-3 sm:p-4">
        {out.total === 0 ? (
          <>
            <p className="font-semibold">Ничего не найдено по «{out.query}»</p>
            <p className="mt-1 text-sm text-ink-600">В тестовом каталоге нет такого артикула или названия. Проверьте номер или спросите специалиста.</p>
            <button onClick={() => onLead(out.query)} className="btn btn-outline mt-3 h-10 text-sm"><Headset size={16} /> Спросить специалиста</button>
          </>
        ) : (
          <>
            <p className="mb-2 text-sm text-ink-600">Найдено в тестовом каталоге: <b className="num text-ink-950">{out.total}</b></p>
            <ul className="divide-y divide-paper-200">
              {out.results.map((p) => (
                <li key={p.id}>
                  <Link href={`/product/${p.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-2.5 text-sm transition hover:bg-paper-50">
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
        <AlertTriangle size={18} className="mt-0.5 shrink-0" /> {out.message}
      </div>
    )
  if (out.status === 'not-connected')
    return (
      <div role="status" className="mt-3 flex gap-3 rounded-field bg-amaxi-50 p-3 text-sm">
        <PlugZap size={18} className="mt-0.5 shrink-0" /> {out.message}
      </div>
    )
  return (
    <motion.div role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-3 rounded-field border border-paper-200 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <DemoBadge>Образец выдачи</DemoBadge>
        <span className="text-ink-600">{out.kind === 'vin' ? 'Распознан VIN:' : 'Распознан артикул:'}</span>
        <span className="font-mono font-semibold">{out.query}</span>
      </div>
      <div className="divide-y divide-paper-200 rounded-md border border-paper-200 text-sm">
        {['Предложение 1', 'Предложение 2', 'Аналог'].map((r) => (
          <div key={r} className="grid grid-cols-[1fr_auto] items-center gap-3 px-3 py-2.5 text-ink-600 sm:grid-cols-[1fr_90px_90px]">
            <span>{r} <span className="text-ink-400">(бренд, срок)</span></span>
            <span className="hidden font-mono sm:block">— ₽</span>
            <span className="text-right font-mono">нал.: —</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs leading-relaxed text-ink-600">
        Макет структуры: цены, остатки и сроки не показываются, реальных данных нет.
        {out.kind === 'vin' ? ' По VIN надёжнее всего подбор со специалистом.' : ''}
      </p>
      <button onClick={() => onLead(out.query)} className="btn btn-outline mt-3 h-10 text-sm">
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

  const pickRoute = (r: Route) => { setRoute(r); setOut(null); setValue('') }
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
    <div className="rounded-panel bg-paper-0 p-2 text-ink-950 sm:p-2.5">
      <div role="tablist" aria-label="Способ подбора" className="grid grid-cols-3 gap-1 rounded-[10px] bg-paper-50 p-1">
        {ROUTES.map(({ id, icon: Icon, title, sub }) => {
          const on = route === id
          return (
            <button key={id} role="tab" aria-selected={on} onClick={() => pickRoute(id)} title={sub}
              className={`relative flex items-center justify-center gap-2 rounded-[7px] px-2 py-2.5 text-[13px] font-semibold transition-colors sm:text-sm ${on ? 'text-ink-950' : 'text-ink-600 hover:text-ink-950'}`}>
              {on && <motion.span layoutId="route-pill" className="absolute inset-0 rounded-[7px] border border-paper-200 bg-paper-0" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
              <Icon size={17} className="relative shrink-0" />
              <span className="relative">{title}</span>
            </button>
          )
        })}
      </div>

      <div className="p-2 pt-3 sm:p-3">
        {/* Смена режима: старое содержимое уходит вверх, новое приходит снизу; высота панели подстраивается. */}
        <AnimatePresence mode="wait" initial={false}>
        <motion.div key={route} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
        {route === 'car' ? (
          <div className="flex flex-col gap-3 rounded-field border border-dashed border-paper-200 p-4 text-sm text-ink-600 sm:flex-row sm:items-center sm:justify-between">
            Марку, модель и год выберите в блоке подбора ниже.
            <a href="#vehicle" className="btn btn-dark h-10 text-sm"><ArrowDown size={15} /> К подбору</a>
          </div>
        ) : (
          <>
            <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor="q" className="sr-only">{isVin ? 'VIN' : 'Артикул'}</label>
              <div className="relative flex-1">
                <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
                <input id="q" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="off" spellCheck={false}
                  placeholder={isVin ? 'VIN, 17 символов' : 'Артикул, OEM или название'}
                  className="field h-14 pl-12 font-mono text-[17px] placeholder:font-sans placeholder:text-base" />
              </div>
              <button type="submit" className="btn btn-primary btn-sheen h-14 px-8 text-base">Найти</button>
            </form>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-ink-600">
              <span className="flex items-center gap-2">
                Например:
                <button type="button" onClick={() => { const v = EXAMPLE[isVin ? 'vin' : 'article']; setValue(v); setOut(search(v)) }}
                  className="rounded-md border border-paper-200 px-2.5 py-1 font-mono text-ink-950 transition hover:border-ink-950">
                  {EXAMPLE[isVin ? 'vin' : 'article']}
                </button>
              </span>
              <span role="group" aria-label="Источник данных" className="inline-flex rounded-md bg-paper-50 p-0.5 font-semibold">
                <button type="button" aria-pressed={mode === 'demo'} onClick={() => { setMode('demo'); setOut(null) }}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 transition ${mode === 'demo' ? 'bg-paper-0 text-ink-950 shadow-[0_0_0_1px_var(--color-paper-200)]' : 'hover:text-ink-950'}`}>
                  <FlaskConical size={13} /> Демо
                </button>
                <button type="button" aria-pressed={mode === 'abcp'} onClick={() => { setMode('abcp'); setOut(null) }}
                  className={`flex items-center gap-1.5 rounded px-2.5 py-1.5 transition ${mode === 'abcp' ? 'bg-paper-0 text-ink-950 shadow-[0_0_0_1px_var(--color-paper-200)]' : 'hover:text-ink-950'}`}>
                  <PlugZap size={13} /> ABCP не подключён
                </button>
              </span>
            </div>
            {out && <Result out={out} onLead={onLead} />}
          </>
        )}

        {isVin && !out && (
          <button onClick={() => onLead()} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4 hover:text-ink-600">
            <Headset size={16} /> Не получается — написать специалисту
          </button>
        )}
        </motion.div>
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Каскад появления: заголовок → текст → поиск → ссылки. */
const intro = { hidden: {}, show: { transition: { staggerChildren: 0.09, delayChildren: 0.1 } } }
const introItem = {
  hidden: { opacity: 0, y: 18, filter: 'blur(6px)' },
  show: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.2, 0.7, 0.2, 1] as const } },
}

export default function Hero({ onLead }: Props) {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()

  // Положение курсора над экраном (−1…1) с пружинным сглаживанием — параллакс без перерисовок React.
  const rawX = useMotionValue(0), rawY = useMotionValue(0)
  const mx = useSpring(rawX, { stiffness: 60, damping: 20, mass: 0.6 })
  const my = useSpring(rawY, { stiffness: 60, damping: 20, mass: 0.6 })
  const onMove = (e: PointerEvent<HTMLElement>) => {
    if (reduce || e.pointerType !== 'mouse' || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    rawX.set(((e.clientX - r.left) / r.width) * 2 - 1)
    rawY.set(((e.clientY - r.top) / r.height) * 2 - 1)
  }
  const onLeave = () => { rawX.set(0); rawY.set(0) }

  // При прокрутке сцена уходит медленнее контента — ощущение глубины.
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] })
  const sceneY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 90])
  const objectY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -50])

  return (
    <section id="top" ref={ref} onPointerMove={onMove} onPointerLeave={onLeave} className="relative isolate overflow-hidden bg-ink-950 text-white">
      <motion.div className="absolute inset-0 -z-10" style={{ y: sceneY }}><HeroBackdrop mx={mx} my={my} /></motion.div>

      <div className="container-x relative grid gap-10 pb-28 pt-10 sm:pt-14 lg:min-h-[640px] lg:grid-cols-[1.08fr_0.92fr] lg:items-center lg:gap-10 lg:pb-32 lg:pt-16">
        <motion.div variants={intro} initial="hidden" animate="show">
          <motion.h1 variants={introItem} className="max-w-[15ch] text-display font-bold">Подберём запчасти для вашего автомобиля</motion.h1>
          <motion.p variants={introItem} className="mt-4 max-w-[52ch] text-base leading-relaxed text-ink-400 sm:text-lg">
            Ищите по артикулу, марке автомобиля или VIN. Если сомневаетесь в подборе, его проверит специалист магазина.
          </motion.p>
          <motion.div variants={introItem} className="mt-7 shadow-[0_30px_60px_-28px_rgba(0,0,0,0.9)]"><SearchPanel onLead={onLead} /></motion.div>
          <motion.div variants={introItem} className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <Link href="/catalog" className="group inline-flex items-center gap-2 font-semibold text-white transition hover:text-amaxi-400">
              Открыть каталог <ArrowRight size={16} className="transition group-hover:translate-x-1" />
            </Link>
            <button onClick={() => onLead()} className="inline-flex items-center gap-2 font-semibold text-ink-400 transition hover:text-white">
              <Headset size={17} /> Обратиться к специалисту
            </button>
            <a href={CONTACTS.phoneHref} className="num inline-flex items-center gap-2 font-semibold text-ink-400 transition hover:text-white">
              <Phone size={17} /> {CONTACTS.phoneDisplay}
            </a>
          </motion.div>
        </motion.div>

        <motion.figure className="relative hidden lg:block" style={{ y: objectY }} aria-hidden>
          <div className="mx-auto w-full max-w-[540px]"><BrakeAssembly mx={mx} my={my} /></div>
          <motion.figcaption className="mt-3 text-center text-xs text-ink-400" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
            Графика сайта: тормозной диск с суппортом, не фотография товара
          </motion.figcaption>
        </motion.figure>
      </div>
    </section>
  )
}
