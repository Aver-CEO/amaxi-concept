import { useMemo, useState, type FormEvent } from 'react'
import { IconSearch } from '../components/icons'
import { CATALOG_CATEGORIES, type Product } from '../data/products'
import { Link } from '../lib/route'
import { fmtPrice, getCategory, getSub, matchesQuery } from '../lib/catalog'
import { getProducts, inventoryStore, useInventory } from '../lib/store'
import { Modal } from '../components/ui'
import { LocalBadge, PageHead, StatusBadge, Thumb, btnGhost, btnPrimary, field, panel, statusOf, stockRow } from './adminUi'

type Sort = 'name' | 'price-asc' | 'price-desc' | 'stock-asc' | 'stock-desc'

function ProductModal({ id, onClose }: { id: string; onClose: () => void }) {
  const inv = useInventory()
  const p = getProducts().find((x) => x.id === id)!
  const edited = !!inv.productEdits[id]
  const s = stockRow(inv.stock, id)
  const [err, setErr] = useState('')
  const [saved, setSaved] = useState(false)
  const [noChange, setNoChange] = useState(false)

  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const priceRaw = String(d.get('price') ?? '').trim()
    if (!/^\d+$/.test(priceRaw)) { setErr('Цена: целое число рублей, без дробей и минуса'); setSaved(false); return }
    const next = {
      name: String(d.get('name')), brand: String(d.get('brand')), article: String(d.get('article')).trim().toUpperCase(),
      price: Number(priceRaw), description: String(d.get('description')).trim(),
    }
    const changed = Object.fromEntries(Object.entries(next).filter(([k, v]) => v !== (p[k as keyof typeof next] ?? ''))) as typeof next
    if (Object.keys(changed).length === 0) { setErr(''); setSaved(false); setNoChange(true); return }
    setNoChange(false)
    const res = inventoryStore.updateProduct(id, changed)
    if (res.ok) { setErr(''); setSaved(true) } else { setErr(res.error); setSaved(false) }
  }

  const cat = getCategory(p.category), sub = getSub(p.category, p.sub)
  return (
    <div>
      <div className="flex items-center gap-3">
        <Thumb p={p} size="size-16" />
        <div className="min-w-0">
          <p className="text-xs text-ink-600"><span className="font-mono">{p.article}</span> · OEM <span className="font-mono">{p.oem.join(', ')}</span></p>
          <p className="text-sm text-ink-600">{cat?.title} › {sub?.title}</p>
          <div className="mt-1 flex flex-wrap gap-1.5"><LocalBadge />{edited && <LocalBadge>Изменено локально</LocalBadge>}</div>
        </div>
      </div>

      <div className="mt-5 overflow-hidden rounded-lg border border-paper-200 text-sm">
        <table className="w-full">
          <thead className="bg-paper-50 text-left text-xs text-ink-600"><tr><th className="px-3 py-2">Место</th><th className="px-2 py-2">Физ.</th><th className="px-2 py-2">Резерв</th><th className="px-3 py-2 text-right">Доступно</th></tr></thead>
          <tbody>
            {[['Магазин', s.store, s.storeAvail], ['Склад', s.warehouse, s.whAvail]].map(([n, l, a]) => (
              <tr key={n as string} className="border-t border-paper-200"><td className="px-3 py-2 font-semibold">{n as string}</td><td className="px-2 py-2 font-mono">{(l as typeof s.store).onHand}</td><td className="px-2 py-2 font-mono">{(l as typeof s.store).reserved}</td><td className="px-3 py-2 text-right font-mono font-bold">{a as number}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="flex flex-wrap gap-2 border-t border-paper-200 p-3">
          {([['receipt', 'Поступление'], ['writeoff', 'Списание'], ['transfer', 'Перемещение']] as const).map(([t, l]) => (
            <Link key={t} href={`/admin/transfers?type=${t}&product=${id}`} onClick={onClose} className={btnGhost}>{l}</Link>
          ))}
        </div>
      </div>

      <form onSubmit={save} className="mt-5 grid gap-3 sm:grid-cols-2" noValidate>
        <div className="sm:col-span-2"><label htmlFor="e-name" className="mb-1 block text-xs font-bold">Название</label><input id="e-name" name="name" defaultValue={p.name} className={field} /></div>
        <div><label htmlFor="e-brand" className="mb-1 block text-xs font-bold">Бренд</label><input id="e-brand" name="brand" defaultValue={p.brand} className={field} /></div>
        <div><label htmlFor="e-article" className="mb-1 block text-xs font-bold">Артикул</label><input id="e-article" name="article" defaultValue={p.article} className={`${field} font-mono`} /></div>
        <div><label htmlFor="e-price" className="mb-1 block text-xs font-bold">Цена, ₽ (демо)</label><input id="e-price" name="price" inputMode="numeric" defaultValue={p.price} className={`${field} font-mono`} /></div>
        <div className="sm:col-span-2"><label htmlFor="e-desc" className="mb-1 block text-xs font-bold">Описание</label><textarea id="e-desc" name="description" rows={3} defaultValue={p.description} className="w-full rounded-lg border border-paper-200 px-3 py-2 text-sm outline-none focus:border-ink-950 focus:ring-4 focus:ring-amaxi-400/30" /></div>
        {err && <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">{err}</p>}
        {noChange && <p role="status" className="text-sm text-ink-600 sm:col-span-2">Изменений нет.</p>}
        {saved && <p role="status" className="text-sm font-semibold text-emerald-700 sm:col-span-2">Сохранено локально в этом браузере.</p>}
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <button type="submit" className={btnPrimary}>Сохранить</button>
          {edited && <button type="button" onClick={() => { inventoryStore.revertProduct(id); setSaved(false); onClose() }} className={btnGhost}>Вернуть исходные данные</button>}
        </div>
        <p className="text-xs text-ink-600 sm:col-span-2">Правки попадают в публичный каталог только в этом браузере. Это не изменение реальных данных магазина.</p>
      </form>

      <dl className="mt-5 divide-y divide-paper-200 rounded-lg border border-paper-200 text-sm">
        {p.specs.map(([k, v]) => <div key={k} className="grid grid-cols-2 gap-3 px-3 py-2"><dt className="text-ink-600">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
      </dl>
    </div>
  )
}

export default function ProductsAdmin() {
  const inv = useInventory()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  const [status, setStatus] = useState('')
  const [sort, setSort] = useState<Sort>('name')
  const [open, setOpen] = useState<string | null>(null)

  const rows = useMemo(() => {
    const list = getProducts()
      .map((p) => ({ p, ...stockRow(inv.stock, p.id) }))
      .filter((r) => (!cat || r.p.category === cat) && (!status || statusOf(r.available) === status) && matchesQuery(r.p, q))
    const cmp: Record<Sort, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
      name: (a, b) => a.p.name.localeCompare(b.p.name, 'ru'),
      'price-asc': (a, b) => a.p.price - b.p.price, 'price-desc': (a, b) => b.p.price - a.p.price,
      'stock-asc': (a, b) => a.available - b.available, 'stock-desc': (a, b) => b.available - a.available,
    }
    return list.sort(cmp[sort])
  }, [inv, q, cat, status, sort])

  return (
    <>
      <PageHead title="Товары" sub="Откройте строку, чтобы увидеть подробности и изменить данные (только локально)." />
      <div className={`${panel} mb-4 grid gap-2 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_180px_160px_190px]`}>
        <div className="relative"><IconSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск товаров" placeholder="Артикул, OEM или название" className={`${field} pl-9`} /></div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Категория" className={field}><option value="">Все категории</option>{CATALOG_CATEGORIES.map((c) => <option key={c.slug} value={c.slug}>{c.title}</option>)}</select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус остатка" className={field}><option value="">Любой остаток</option><option value="ok">В наличии</option><option value="low">Низкий</option><option value="out">Нет</option></select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Сортировка" className={field}>
          <option value="name">По названию</option><option value="price-asc">Цена: по возрастанию</option><option value="price-desc">Цена: по убыванию</option><option value="stock-asc">Остаток: по возрастанию</option><option value="stock-desc">Остаток: по убыванию</option>
        </select>
      </div>

      <div className={`${panel} overflow-x-auto`}>
        <table className="w-full min-w-[860px] text-sm">
          <thead className="border-b border-paper-200 bg-paper-50 text-left text-xs text-ink-600">
            <tr><th className="w-16 px-3 py-2.5" /><th className="px-2 py-2.5">Название</th><th className="px-2 py-2.5">Бренд</th><th className="px-2 py-2.5">Артикул</th><th className="px-2 py-2.5">Категория</th><th className="px-2 py-2.5 text-right">Цена</th><th className="px-2 py-2.5 text-right">Магазин</th><th className="px-2 py-2.5 text-right">Склад</th><th className="px-3 py-2.5 text-right">Доступно</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.id} onClick={() => setOpen(r.p.id)} className="cursor-pointer border-b border-paper-200 transition-colors duration-150 last:border-0 hover:bg-amaxi-400/10">
                <td className="px-3 py-2"><Thumb p={r.p} /></td>
                <td className="px-2 py-2"><button onClick={(e) => { e.stopPropagation(); setOpen(r.p.id) }} className="text-left font-semibold hover:underline">{r.p.name}</button>{inv.productEdits[r.p.id] && <span className="ml-2 align-middle"><LocalBadge>изменено</LocalBadge></span>}</td>
                <td className="px-2 py-2 text-ink-600">{r.p.brand}</td>
                <td className="px-2 py-2 font-mono text-xs">{r.p.article}</td>
                <td className="px-2 py-2 text-ink-600">{getCategory(r.p.category)?.title}</td>
                <td className="px-2 py-2 text-right font-mono">{fmtPrice(r.p.price)}</td>
                <td className="px-2 py-2 text-right font-mono">{r.storeAvail}</td>
                <td className="px-2 py-2 text-right font-mono">{r.whAvail}</td>
                <td className="px-3 py-2 text-right"><span className="mr-2 font-mono font-bold">{r.available}</span><StatusBadge available={r.available} /></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={9} className="p-8 text-center text-ink-600">Товары не найдены.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-600">Показано: {rows.length}. «Магазин» и «Склад»: доступное количество (физический остаток минус резерв).</p>

      <Modal open={!!open} onClose={() => setOpen(null)} title={open ? getProducts().find((p) => p.id === open)?.name ?? '' : ''} wide>
        {open && <ProductModal key={open} id={open} onClose={() => setOpen(null)} />}
      </Modal>
    </>
  )
}

export type { Product }
