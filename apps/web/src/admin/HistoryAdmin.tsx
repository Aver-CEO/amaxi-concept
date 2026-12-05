import { useMemo, useState } from 'react'
import { IconSearch } from '../components/icons'
import { getProducts, useInventory } from '../lib/store'
import { matchesQuery } from '../lib/catalog'
import { MAX_HISTORY } from '@amaxi/domain'
import { PageHead, TYPE_LABEL, TypeBadge, field, fmtDateTime, panel, placeLabel } from './adminUi'
import type { MovementType } from '@amaxi/domain'

export default function HistoryAdmin() {
  const inv = useInventory()
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const products = getProducts()

  const rows = useMemo(() => inv.movements.filter((m) => {
    if (type && m.type !== type) return false
    const p = products.find((x) => x.id === m.productId)
    return !q || (!!p && matchesQuery(p, q))
  }), [inv, type, q, products])

  const types: MovementType[] = ['receipt', 'writeoff', 'transfer', 'reservation', 'reservation_release', 'adjustment']

  return (
    <>
      <PageHead title="История операций" sub={`Журнал только для чтения: записи нельзя изменить или удалить. Хранятся последние ${MAX_HISTORY}.`} />
      <div className={`${panel} mb-4 grid gap-2 p-3 sm:grid-cols-[200px_1fr]`}>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Тип операции" className={field}>
          <option value="">Все типы</option>{types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <div className="relative"><IconSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" /><input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Фильтр по товару" placeholder="Товар: артикул или название" className={`${field} pl-9`} /></div>
      </div>

      <div className={`${panel} overflow-x-auto`}>
        <table className="w-full min-w-[820px] text-sm" data-testid="history-table">
          <thead className="border-b border-paper-200 bg-paper-50 text-left text-xs text-ink-600">
            <tr><th className="px-3 py-2.5">ID</th><th className="px-2 py-2.5">Дата и время</th><th className="px-2 py-2.5">Тип</th><th className="px-2 py-2.5">Товар</th><th className="px-2 py-2.5">Место</th><th className="px-2 py-2.5 text-right">Кол-во</th><th className="px-3 py-2.5">Причина / комментарий</th></tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const p = products.find((x) => x.id === m.productId)
              return (
                <tr key={m.id} className="border-b border-paper-200 last:border-0" data-testid="history-row">
                  <td className="px-3 py-2 font-mono text-xs text-ink-600">{m.id}</td>
                  <td className="whitespace-nowrap px-2 py-2">{fmtDateTime(m.createdAt)}</td>
                  <td className="px-2 py-2"><TypeBadge type={m.type} /></td>
                  <td className="px-2 py-2"><p className="max-w-[260px] truncate font-semibold">{p?.name}</p><p className="font-mono text-xs text-ink-600">{p?.article}</p></td>
                  <td className="whitespace-nowrap px-2 py-2">{placeLabel(m)}</td>
                  <td className="px-2 py-2 text-right font-mono font-semibold">
                    {m.type === 'adjustment' && m.before !== undefined && m.after !== undefined
                      ? <span title="Остаток до → после корректировки">{m.after > m.before ? '+' : '−'}{m.quantity}<span className="block text-xs font-normal text-ink-600">{m.before} → {m.after}</span></span>
                      : m.quantity}
                  </td>
                  <td className="px-3 py-2 text-ink-600">{[m.reason, m.comment].filter(Boolean).join('. ') || 'нет'}</td>
                </tr>
              )
            })}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-ink-600">{inv.movements.length ? 'По фильтрам записей нет.' : 'Операций пока нет.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-ink-600">Записей: {rows.length}</p>
    </>
  )
}
