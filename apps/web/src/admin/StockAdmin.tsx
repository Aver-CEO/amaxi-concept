import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Link } from '../lib/route'
import { getProducts, useInventory } from '../lib/store'
import { matchesQuery } from '../lib/catalog'
import { PageHead, StatusBadge, Thumb, btnGhost, field, panel, statusOf, stockRow } from './adminUi'

export default function StockAdmin() {
  const inv = useInventory()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')

  const rows = useMemo(
    () => getProducts().map((p) => ({ p, ...stockRow(inv.stock, p.id) }))
      .filter((r) => (!status || statusOf(r.available) === status) && matchesQuery(r.p, q))
      .sort((a, b) => a.available - b.available || a.p.name.localeCompare(b.p.name, 'ru')),
    [inv, q, status],
  )

  return (
    <>
      <PageHead title="Остатки" sub="Доступно = физический остаток − резерв. Сначала позиции с наименьшим остатком." />
      <div className={`${panel} mb-4 grid gap-2 p-3 sm:grid-cols-[1fr_200px]`}>
        <div className="relative"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Поиск остатков" placeholder="Артикул, OEM или название" className={`${field} pl-9`} /></div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Статус" className={field}><option value="">Все позиции</option><option value="out">Нет в наличии</option><option value="low">Низкий остаток</option><option value="ok">В наличии</option></select>
      </div>

      <div className={`${panel} overflow-x-auto`}>
        <table className="w-full min-w-[900px] text-sm">
          <thead className="border-b border-paper-200 bg-paper-50 text-xs text-ink-600">
            <tr>
              <th rowSpan={2} className="px-3 py-2 text-left">Товар</th>
              <th colSpan={3} className="border-l border-paper-200 px-2 py-1.5 text-center">Магазин</th>
              <th colSpan={3} className="border-l border-paper-200 px-2 py-1.5 text-center">Склад</th>
              <th rowSpan={2} className="border-l border-paper-200 px-2 py-2 text-right">Всего доступно</th>
              <th rowSpan={2} className="px-2 py-2 text-left">Статус</th>
              <th rowSpan={2} className="px-3 py-2 text-right">Операция</th>
            </tr>
            <tr className="border-t border-paper-200">
              {['Физ.', 'Резерв', 'Дост.', 'Физ.', 'Резерв', 'Дост.'].map((h, i) => <th key={i} className={`px-2 py-1.5 text-right font-semibold ${i % 3 === 0 ? 'border-l border-paper-200' : ''}`}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.id} className="border-b border-paper-200 last:border-0 hover:bg-paper-50/70" data-testid={`stock-${r.p.id}`}>
                <td className="px-3 py-2"><div className="flex items-center gap-3"><Thumb p={r.p} size="size-9" /><div className="min-w-0"><p className="max-w-[260px] truncate font-semibold">{r.p.name}</p><p className="font-mono text-xs text-ink-600">{r.p.article}</p></div></div></td>
                <td className="border-l border-paper-200 px-2 py-2 text-right font-mono">{r.store.onHand}</td><td className="px-2 py-2 text-right font-mono text-ink-600">{r.store.reserved}</td><td className="px-2 py-2 text-right font-mono font-bold">{r.storeAvail}</td>
                <td className="border-l border-paper-200 px-2 py-2 text-right font-mono">{r.warehouse.onHand}</td><td className="px-2 py-2 text-right font-mono text-ink-600">{r.warehouse.reserved}</td><td className="px-2 py-2 text-right font-mono font-bold">{r.whAvail}</td>
                <td className="border-l border-paper-200 px-2 py-2 text-right font-mono text-base font-bold">{r.available}</td>
                <td className="px-2 py-2"><StatusBadge available={r.available} /></td>
                <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                  <Link href={`/admin/transfers?type=receipt&product=${r.p.id}`} className={btnGhost}>+ Приход</Link>
                  <Link href={`/admin/transfers?type=transfer&product=${r.p.id}`} className={btnGhost}>Переместить</Link>
                </div></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={10} className="p-8 text-center text-ink-600">Ничего не найдено.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  )
}
