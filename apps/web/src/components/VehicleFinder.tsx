import { useState, type FormEvent } from 'react'
import { motion } from 'motion/react'
import { Car, Search, Info } from 'lucide-react'

const BRANDS = ['Audi', 'BMW', 'Chevrolet', 'Citroën', 'Ford', 'Honda', 'Hyundai', 'Kia', 'Lada (ВАЗ)', 'Mazda', 'Mercedes-Benz', 'Mitsubishi', 'Nissan', 'Opel', 'Peugeot', 'Renault', 'Skoda', 'Subaru', 'Suzuki', 'Toyota', 'Volkswagen', 'Volvo']
const YEARS = Array.from({ length: 2026 - 1989 }, (_, i) => 2026 - i)

const field = 'field'

export default function VehicleFinder({ onLead }: { onLead: (prefill?: string) => void }) {
  const [done, setDone] = useState<string | null>(null)
  const [err, setErr] = useState('')

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const brand = String(d.get('brand') ?? ''), model = String(d.get('model') ?? '').trim(), year = String(d.get('year') ?? '')
    if (!brand || !model || !year) { setErr('Укажите марку, модель и год выпуска.'); setDone(null); return }
    setErr(''); setDone(`${brand} ${model}, ${year}`)
  }

  return (
    <section id="vehicle" className="relative z-10 -mt-16 pb-6">
      <div className="container-x">
        <div className="rounded-panel border border-paper-200 bg-paper-0 p-5 shadow-[0_24px_48px_-32px_rgba(27,30,35,0.45)] sm:p-7">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-field bg-amaxi-400 text-ink-950"><Car size={22} /></span>
            <div>
              <h2 className="text-xl font-bold sm:text-[22px]">Подбор по автомобилю</h2>
              <p className="mt-1 text-sm text-ink-600">Укажите марку, модель и год — передадим данные специалисту для подбора.</p>
            </div>
          </div>
          <form onSubmit={submit} noValidate className="mt-6 grid gap-3 md:grid-cols-[1fr_1fr_0.7fr_auto]">
            <div>
              <label htmlFor="v-brand" className="mb-1.5 block text-sm font-semibold">Марка</label>
              <select id="v-brand" name="brand" defaultValue="" className={field}>
                <option value="" disabled>Выберите марку</option>
                {BRANDS.map((b) => <option key={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="v-model" className="mb-1.5 block text-sm font-semibold">Модель</label>
              <input id="v-model" name="model" autoComplete="off" placeholder="Например, Camry" className={field} />
            </div>
            <div>
              <label htmlFor="v-year" className="mb-1.5 block text-sm font-semibold">Год выпуска</label>
              <select id="v-year" name="year" defaultValue="" className={field}>
                <option value="" disabled>Год</option>
                {YEARS.map((y) => <option key={y}>{y}</option>)}
              </select>
            </div>
            <button type="submit" className="btn btn-dark self-end px-6">
              <Search size={18} /> Найти запчасти
            </button>
          </form>
          {err && <p role="alert" className="mt-3 text-sm font-semibold text-red-600">{err}</p>}
          {done && (
            <motion.div role="status" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex flex-col gap-3 rounded-field bg-paper-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex gap-3 text-sm text-ink-600">
                <Info size={18} className="mt-0.5 shrink-0 text-ink-950" />
                <span>Вы выбрали <b className="text-ink-950">{done}</b>. Подбор по автомобилю здесь не выполняется и совместимость не проверялась: он появится после подключения каталога магазина (ABCP). Можно открыть тестовый каталог или передать данные специалисту.</span>
              </p>
              <button onClick={() => onLead(done)} type="button" className="btn btn-primary shrink-0 text-sm">Передать специалисту</button>
            </motion.div>
          )}
        </div>
      </div>
    </section>
  )
}
