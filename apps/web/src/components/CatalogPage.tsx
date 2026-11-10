import { useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Headset, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { CATALOG_CATEGORIES } from '../data/products'
import { getProducts, useInventory } from '../lib/store'
import { buildSearch, catalogUrl, filterProducts, fmtPrice, getCategory, getSub, parseQuery, type CatalogQuery, type SortKey } from '../lib/catalog'
import { Link, replaceSearch, useSearch } from '../lib/route'
import { PartArt } from './Parts'
import { Breadcrumbs, DemoNote, ProductCard } from './Shop'

function Group({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-paper-200 pt-5 first:border-t-0 first:pt-0">
      <h2 className="mb-3 text-[13px] font-semibold text-ink-600">{title}</h2>
      {children}
    </section>
  )
}

function Filters({ f, update, onReset }: { f: CatalogQuery; update: (p: Partial<CatalogQuery>) => void; onReset: () => void }) {
  const scoped = getProducts().filter((p) => (!f.cat || p.category === f.cat) && (!f.sub || p.sub === f.sub))
  const brands = [...new Set(scoped.map((p) => p.brand))].sort((a, b) => a.localeCompare(b, 'ru'))
  const prices = scoped.map((p) => p.price)
  const lo = prices.length ? Math.min(...prices) : 0
  const hi = prices.length ? Math.max(...prices) : 0
  const toggle = (b: string) => update({ brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b] })
  const dirty = !!(f.q || f.cat || f.brands.length || f.min !== null || f.max !== null || f.inStock)
  const row = (on: boolean) => `flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-sm transition-colors ${on ? 'bg-ink-950 font-semibold text-white' : 'hover:bg-paper-100'}`

  return (
    <div className="space-y-5">
      <Group title="Категория">
        <ul className="space-y-0.5">
          <li>
            <button onClick={() => update({ cat: '', sub: '', brands: [] })} aria-current={!f.cat ? 'true' : undefined} className={row(!f.cat)}>
              Все товары <span className={`num text-xs ${!f.cat ? 'text-ink-400' : 'text-ink-500'}`}>{getProducts().length}</span>
            </button>
          </li>
          {CATALOG_CATEGORIES.map((c) => (
            <li key={c.slug}>
              <button onClick={() => update({ cat: c.slug, sub: '', brands: [] })} aria-current={f.cat === c.slug ? 'true' : undefined} className={row(f.cat === c.slug)}>
                {c.title}
                <span className={`num text-xs ${f.cat === c.slug ? 'text-ink-400' : 'text-ink-500'}`}>{getProducts().filter((p) => p.category === c.slug).length}</span>
              </button>
              {f.cat === c.slug && (
                <ul className="mb-1 ml-2.5 mt-1 space-y-0.5 border-l border-paper-200 pl-2">
                  {c.subs.map((s) => (
                    <li key={s.slug}>
                      <button onClick={() => update({ sub: f.sub === s.slug ? '' : s.slug })} aria-current={f.sub === s.slug ? 'true' : undefined}
                        className={`relative w-full rounded-md px-2 py-1.5 text-left text-sm transition-colors ${f.sub === s.slug ? 'font-semibold text-ink-950 before:absolute before:-left-[9px] before:top-1 before:bottom-1 before:w-0.5 before:bg-amaxi-400' : 'text-ink-600 hover:text-ink-950'}`}>{s.title}</button>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </Group>

      <Group title="Бренд">
        <ul className="space-y-0.5">
          {brands.map((b) => (
            <li key={b}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-1 py-1.5 text-sm hover:bg-paper-100">
                <input type="checkbox" checked={f.brands.includes(b)} onChange={() => toggle(b)} className="size-4 rounded accent-ink-950" />
                {b}
                <span className="num ml-auto text-xs text-ink-500">{scoped.filter((p) => p.brand === b).length}</span>
              </label>
            </li>
          ))}
        </ul>
      </Group>

      <Group title="Цена, ₽">
        <div className="grid grid-cols-2 gap-2">
          <input aria-label="Цена от" inputMode="numeric" placeholder={`от ${lo}`} value={f.min ?? ''} className="field num h-10 text-sm"
            onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); update({ min: d === '' ? null : Number(d) }) }} />
          <input aria-label="Цена до" inputMode="numeric" placeholder={`до ${hi}`} value={f.max ?? ''} className="field num h-10 text-sm"
            onChange={(e) => { const d = e.target.value.replace(/\D/g, ''); update({ max: d === '' ? null : Number(d) }) }} />
        </div>
      </Group>

      <Group title="Наличие">
        <label className="flex cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={f.inStock} onChange={(e) => update({ inStock: e.target.checked })} className="size-4 accent-ink-950" />
          Только в наличии
        </label>
      </Group>

      {dirty && <button onClick={onReset} className="btn btn-outline h-10 w-full text-sm">Сбросить фильтры</button>}
    </div>
  )
}

/** Активные фильтры над выдачей: видно, что выбрано, и каждый снимается в один клик. */
function ActiveChips({ f, update }: { f: CatalogQuery; update: (p: Partial<CatalogQuery>) => void }) {
  const chips: { label: string; clear: Partial<CatalogQuery> }[] = []
  if (f.q) chips.push({ label: `«${f.q}»`, clear: { q: '' } })
  const cat = getCategory(f.cat)
  if (cat) chips.push({ label: cat.title, clear: { cat: '', sub: '', brands: [] } })
  const sub = getSub(f.cat, f.sub)
  if (sub) chips.push({ label: sub.title, clear: { sub: '' } })
  for (const b of f.brands) chips.push({ label: b, clear: { brands: f.brands.filter((x) => x !== b) } })
  if (f.min !== null) chips.push({ label: `от ${fmtPrice(f.min)}`, clear: { min: null } })
  if (f.max !== null) chips.push({ label: `до ${fmtPrice(f.max)}`, clear: { max: null } })
  if (f.inStock) chips.push({ label: 'В наличии', clear: { inStock: false } })
  if (!chips.length) return null
  return (
    <ul className="mt-3 flex flex-wrap gap-2" aria-label="Выбранные фильтры">
      <AnimatePresence initial={false}>
        {chips.map((c) => (
          <motion.li key={c.label} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ duration: 0.15 }}>
            <button onClick={() => update(c.clear)} aria-label={`Убрать фильтр: ${c.label}`}
              className="num inline-flex items-center gap-1.5 rounded-full border border-paper-200 bg-paper-0 py-1 pl-3 pr-2 text-[13px] font-medium transition-colors hover:border-ink-950">
              {c.label} <X size={14} className="text-ink-400" />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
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
  const activeCount = (f.cat ? 1 : 0) + f.brands.length + (f.min !== null ? 1 : 0) + (f.max !== null ? 1 : 0) + (f.inStock ? 1 : 0)

  return (
    <div className="pb-20">
      <div className="border-b border-paper-200 bg-paper-0">
        <div className="container-x py-5 sm:py-7">
          <Breadcrumbs items={crumbs} />
          <h1 className="mt-3 text-[26px] font-bold leading-tight sm:text-[32px]">{title}</h1>
        </div>
      </div>

      <div className="container-x mt-6">
        <DemoNote />
        <div className="mt-6 grid gap-8 lg:grid-cols-[248px_minmax(0,1fr)]">
          <aside className="hidden lg:block" aria-label="Фильтры">
            <div className="sticky top-24 rounded-card border border-paper-200 bg-paper-0 p-4">
              <Filters f={f} update={update} onReset={reset} />
            </div>
          </aside>

          <div className="min-w-0">
            <div className="flex gap-2">
              <div className="relative min-w-0 flex-1">
                <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                <input value={f.q} onChange={(e) => update({ q: e.target.value })} type="search" aria-label="Поиск по каталогу" autoComplete="off"
                  placeholder="Артикул, OEM-номер или название" className="field pl-10" />
              </div>
              <button onClick={() => setOpen(true)} className="btn btn-outline relative shrink-0 px-3.5 text-sm lg:hidden">
                <SlidersHorizontal size={16} /> Фильтры
                {activeCount > 0 && <span className="num grid size-5 place-items-center rounded-full bg-amaxi-400 text-[11px] font-bold">{activeCount}</span>}
              </button>
            </div>

            <ActiveChips f={f} update={update} />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink-600" role="status" aria-live="polite">Найдено товаров: <b className="num font-semibold text-ink-950">{results.length}</b></p>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="sort">Сортировка</label>
                <select id="sort" value={f.sort} onChange={(e) => update({ sort: e.target.value as SortKey })} className="field h-10 w-auto pr-8 text-sm font-medium">
                  <option value="name-asc">По названию: А–Я</option>
                  <option value="name-desc">По названию: Я–А</option>
                  <option value="price-asc">Сначала дешевле</option>
                  <option value="price-desc">Сначала дороже</option>
                </select>
                <div className="inline-flex rounded-field border border-paper-200 bg-paper-0 p-0.5" role="group" aria-label="Вид списка">
                  {([['grid', LayoutGrid, 'Сетка'], ['list', List, 'Список']] as const).map(([v, Icon, label]) => (
                    <button key={v} onClick={() => update({ view: v })} aria-pressed={f.view === v} aria-label={label}
                      className={`grid size-9 place-items-center rounded-md transition-colors ${f.view === v ? 'bg-ink-950 text-white' : 'text-ink-600 hover:bg-paper-100'}`}><Icon size={16} /></button>
                  ))}
                </div>
              </div>
            </div>

            {showTiles && (
              <ul className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {CATALOG_CATEGORIES.map((c) => (
                  <li key={c.slug}>
                    <Link href={catalogUrl({ cat: c.slug })} className="group flex items-center gap-3 rounded-card border border-paper-200 bg-paper-0 p-2 pr-3 transition-colors hover:border-ink-400">
                      <span className="art-tile size-12 shrink-0 rounded-md">
                        <PartArt name={c.art} className="absolute inset-0 m-auto h-[92%] w-[92%]" />
                      </span>
                      <span className="text-[13px] font-semibold leading-tight">{c.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {results.length === 0 ? (
              <div className="mt-8 rounded-card border border-dashed border-paper-200 bg-paper-0 p-8 text-center">
                <p className="text-lg font-bold">Ничего не найдено</p>
                <p className="mx-auto mt-2 max-w-md text-sm text-ink-600">
                  {f.q ? <>Нет товаров по запросу «{f.q}». Проверьте артикул или измените фильтры.</> : 'По выбранным фильтрам товаров нет.'}
                </p>
                <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
                  <button onClick={reset} className="btn btn-dark text-sm">Сбросить фильтры</button>
                  <button onClick={() => onLead(f.q)} className="btn btn-outline text-sm"><Headset size={16} /> Спросить специалиста</button>
                </div>
              </div>
            ) : (
              <div className={`mt-5 grid gap-3 sm:gap-4 ${f.view === 'list' ? 'grid-cols-1' : 'grid-cols-2 xl:grid-cols-3'}`}>
                <h2 className="sr-only">Товары</h2>
                {results.map((p) => <ProductCard key={p.id} p={p} view={f.view} />)}
              </div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-[65] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink-950/60" onClick={() => setOpen(false)} />
            <motion.aside role="dialog" aria-modal="true" aria-label="Фильтры" className="absolute inset-y-0 left-0 flex w-[88%] max-w-sm flex-col bg-paper-0 shadow-2xl"
              initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: 0.25 }}>
              <div className="flex items-center justify-between border-b border-paper-200 p-4">
                <b className="text-lg">Фильтры</b>
                <button onClick={() => setOpen(false)} aria-label="Закрыть фильтры" className="grid size-9 place-items-center rounded-full bg-paper-50"><X size={18} /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-4"><Filters f={f} update={update} onReset={reset} /></div>
              <div className="border-t border-paper-200 p-4">
                <button onClick={() => setOpen(false)} className="btn btn-primary w-full">Показать товары: {results.length}</button>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
