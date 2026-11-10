import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Headset, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { CATALOG_CATEGORIES } from '../data/products'
import { getProducts, useInventory } from '../lib/store'
import { buildSearch, catalogUrl, filterProducts, getCategory, getSub, parseQuery, type CatalogQuery, type SortKey } from '../lib/catalog'
import { Link, replaceSearch, useSearch } from '../lib/route'
import { PartArt } from './Parts'
import { Breadcrumbs, DemoNote, ProductCard } from './Shop'

const inputCls = 'h-11 w-full rounded-field border border-paper-200 bg-paper-0 px-3 text-sm outline-none transition focus:border-ink-950 focus:ring-4 focus:ring-amaxi-400/30'

function Filters({ f, update, onReset }: { f: CatalogQuery; update: (p: Partial<CatalogQuery>) => void; onReset: () => void }) {
  const scoped = getProducts().filter((p) => (!f.cat || p.category === f.cat) && (!f.sub || p.sub === f.sub))
  const brands = [...new Set(scoped.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, 'ru'))
  const prices = scoped.map((p) => p.price)
  const lo = prices.length ? Math.min(...prices) : 0
  const hi = prices.length ? Math.max(...prices) : 0
  const toggle = (b: string) => update({ brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b] })
  const dirty = !!(f.q || f.cat || f.brands.length || f.min !== null || f.max !== null || f.inStock)

  return (
    <div className="space-y-7">
      <section>
        <h3 className="mb-3 text-sm font-extrabold">Категории</h3>
        <ul className="space-y-0.5 text-sm">
          <li>
            <button onClick={() => update({ cat: '', sub: '', brands: [] })} aria-current={!f.cat ? 'true' : undefined}
              className={`w-full rounded-lg px-3 py-2 text-left transition hover:bg-paper-200/60 ${!f.cat ? 'bg-ink-950 font-bold text-white hover:bg-ink-950' : ''}`}>Все товары</button>
          </li>
          {CATALOG_CATEGORIES.map((c) => (
            <li key={c.slug}>
              <button onClick={() => update({ cat: c.slug, sub: '', brands: [] })} aria-current={f.cat === c.slug ? 'true' : undefined}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left transition hover:bg-paper-200/60 ${f.cat === c.slug ? 'bg-ink-950 font-bold text-white hover:bg-ink-950' : ''}`}>
                {c.title}
                <span className={`text-xs ${f.cat === c.slug ? 'text-ink-400' : 'text-ink-400'}`}>{getProducts().filter((p) => p.category === c.slug).length}</span>
              </button>
              {f.cat === c.slug && (
                <ul className="mb-1 ml-3 mt-1 space-y-0.5 border-l-2 border-amaxi-400 pl-2">
                  {c.subs.map((s) => (
                    <li key={s.slug}>
                      <button onClick={() => update({ sub: f.sub === s.slug ? '' : s.slug })} aria-current={f.sub === s.slug ? 'true' : undefined}
                        className={`w-full rounded-md px-2 py-1.5 text-left transition hover:bg-paper-200/60 ${f.sub === s.slug ? 'bg-amaxi-400 font-bold' : 'text-ink-600'}`}>{s.title}</button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-extrabold">Бренд</h3>
        <ul className="space-y-1">
          {brands.map((b) => (
            <li key={b}>
              <label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1.5 text-sm hover:bg-paper-200/50">
                <input type="checkbox" checked={f.brands.includes(b)} onChange={() => toggle(b)} className="size-4 accent-ink-950" />
                {b}
                <span className="ml-auto text-xs text-ink-400">{scoped.filter((p) => p.brand === b).length}</span>
              </label>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="mb-3 text-sm font-extrabold">Цена, ₽ <span className="font-normal text-ink-400">(демо)</span></h3>
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Цена от" inputMode="numeric" placeholder={`от ${lo}`} value={f.min ?? ''} className={inputCls}
            onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); update({ min: d === '' ? null : Number(d) }) }} />
          <input aria-label="Цена до" inputMode="numeric" placeholder={`до ${hi}`} value={f.max ?? ''} className={inputCls}
            onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); update({ max: d === '' ? null : Number(d) }) }} />
        </div>
      </section>

      <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={f.inStock} onChange={(e) => update({ inStock: e.target.checked })} className="size-4 accent-ink-950" />
        Только в наличии
      </label>

      {dirty && <button onClick={onReset} className="text-sm font-bold underline underline-offset-4 hover:text-ink-600">Сбросить фильтры</button>}
    </div>
  )
}

export default function CatalogPage({ onLead }: { onLead: (prefill?: string) => void }) {
  const search = useSearch()
  const f = useMemo(() => parseQuery(search), [search])
  const [open, setOpen] = useState(false)

  const update = (patch: Partial<CatalogQuery>) => replaceSearch(buildSearch({ ...f, ...patch }))
  const reset = () => replaceSearch(buildSearch({ view: f.view, sort: f.sort }))
  useInventory() // перерисовка при изменении остатков в админке
  const results = filterProducts(f)

  const cat = getCategory(f.cat)
  const sub = getSub(f.cat, f.sub)
  const title = f.q ? `Результаты по запросу «${f.q}»` : sub?.title ?? cat?.title ?? 'Каталог'
  const crumbs = [
    { label: 'Главная', href: '/' },
    { label: 'Каталог', href: cat || f.q ? '/catalog' : undefined },
    ...(cat ? [{ label: cat.title, href: sub ? catalogUrl({ cat: cat.slug }) : undefined }] : []),
    ...(sub ? [{ label: sub.title }] : []),
  ]
  const showTiles = !f.cat && !f.q && !f.brands.length && f.min === null && f.max === null && !f.inStock

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        </div>
      </div>

      <div className="container-x mt-6">
        <DemoNote />
        <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block" aria-label="Фильтры">
            <Filters f={f} update={update} onReset={reset} />
          </aside>

          <div className="min-w-0">
            <div className="flex gap-2 sm:gap-3">
              <div className="relative min-w-0 flex-1">
                <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                <input value={f.q} onChange={(e) => update({ q: e.target.value })} type="search" aria-label="Поиск по каталогу" autoComplete="off"
                  placeholder="Артикул, OEM или название" className="h-12 w-full rounded-field border border-paper-200 bg-paper-0 pl-10 pr-3 text-base outline-none transition focus:border-ink-950 focus:ring-4 focus:ring-amaxi-400/30" />
              </div>
              <button onClick={() => setOpen(true)} className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-field border border-paper-200 bg-paper-0 px-3.5 text-sm font-bold lg:hidden">
                <SlidersHorizontal size={16} /> Фильтры
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-600" role="status" aria-live="polite">Найдено товаров: <b className="text-ink-950">{results.length}</b></p>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="sort">Сортировка</label>
                <select id="sort" value={f.sort} onChange={(e) => update({ sort: e.target.value as SortKey })} className="h-10 rounded-field border border-paper-200 bg-paper-0 px-3 text-sm font-semibold outline-none focus:border-ink-950">
                  <option value="name-asc">По названию: А–Я</option>
                  <option value="name-desc">По названию: Я–А</option>
                  <option value="price-asc">Сначала дешевле</option>
                  <option value="price-desc">Сначала дороже</option>
                </select>
                <div className="inline-flex rounded-field border border-paper-200 bg-paper-0 p-0.5" role="group" aria-label="Вид списка">
                  {([['grid', LayoutGrid, 'Сетка'], ['list', List, 'Список']] as const).map(([v, Icon, label]) => (
                    <button key={v} onClick={() => update({ view: v })} aria-pressed={f.view === v} aria-label={label}
                      className={`grid size-9 place-items-center rounded-lg transition ${f.view === v ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-paper-50'}`}><Icon size={16} /></button>
                  ))}
                </div>
              </div>
            </div>

            {showTiles && (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {CATALOG_CATEGORIES.map((c) => (
                  <Link key={c.slug} href={catalogUrl({ cat: c.slug })} className="group overflow-hidden rounded-card border border-paper-200 bg-paper-0 transition hover:-translate-y-0.5 hover:border-ink-950/20 hover:shadow-lg">
                    <span className="relative block aspect-[16/10] bg-[radial-gradient(circle_at_50%_35%,#2c323c,#14171c_72%)]">
                      <PartArt name={c.art} className="absolute inset-0 m-auto h-[84%] w-[84%] transition duration-500 group-hover:scale-105" />
                    </span>
                    <span className="block px-3 py-2.5 text-sm font-extrabold leading-tight">{c.title}</span>
                  </Link>
                ))}
              </div>
            )}

            {results.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-paper-200 bg-paper-0 p-8 text-center">
                <p className="text-lg font-extrabold">Ничего не найдено</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
                  {f.q ? <>В тестовом каталоге нет товаров по запросу «{f.q}». Проверьте артикул или измените фильтры.</> : 'По выбранным фильтрам товаров нет.'}
                </p>
                <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
                  <button onClick={reset} className="rounded-field bg-ink-950 px-5 py-3 text-sm font-bold text-white hover:bg-ink-800">Сбросить фильтры</button>
                  <button onClick={() => onLead(f.q)} className="inline-flex items-center justify-center gap-2 rounded-field border border-paper-200 px-5 py-3 text-sm font-bold hover:border-ink-950"><Headset size={16} /> Спросить специалиста</button>
                </div>
              </div>
            ) : (
              <div className={`mt-6 grid gap-4 ${f.view === 'list' ? 'grid-cols-1' : 'grid-cols-1 min-[560px]:grid-cols-2 xl:grid-cols-3'}`}>
                {results.map((p) => <ProductCard key={p.id} p={p} view={f.view} />)}
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[65] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
            <motion.aside role="dialog" aria-modal="true" aria-label="Фильтры" className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-paper-50 shadow-2xl"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <div className="flex items-center justify-between border-b border-paper-200 p-4">
                <b className="text-lg">Фильтры</b>
                <button onClick={() => setOpen(false)} aria-label="Закрыть фильтры" className="grid size-9 place-items-center rounded-full bg-paper-0"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4"><Filters f={f} update={update} onReset={reset} /></div>
              <div className="border-t border-paper-200 p-4">
                <button onClick={() => setOpen(false)} className="h-12 w-full rounded-field bg-amaxi-400 font-extrabold">Показать товары: {results.length}</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
