import { useState, type FormEvent } from 'react'
import { CheckCircle2, Info } from 'lucide-react'
import { Modal, DemoBadge } from './ui'

export type LeadTopic = { title: string; prefill?: string } | null

const field =
  'w-full rounded-field border border-paper-200 bg-paper-50 px-4 py-3 text-base outline-none transition focus:border-ink-950 focus:bg-white'

export default function LeadModal({ topic, onClose }: { topic: LeadTopic; onClose: () => void }) {
  const [sent, setSent] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const close = () => { setSent(false); setErrors({}); onClose() }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const d = new FormData(e.currentTarget)
    const phone = String(d.get('phone') ?? '').replace(/\D/g, '')
    const errs: Record<string, string> = {}
    if (!String(d.get('name') ?? '').trim()) errs.name = 'Укажите имя'
    if (phone.length < 10) errs.phone = 'Введите номер телефона'
    setErrors(errs)
    if (!Object.keys(errs).length) setSent(true) // данные НИКУДА не отправляются
  }

  return (
    <Modal open={!!topic} onClose={close} title={topic?.title ?? ''}>
      <div className="mb-5 flex gap-3 rounded-field bg-amaxi-400/15 p-3 text-sm">
        <Info size={18} className="mt-0.5 shrink-0" />
        <p><DemoBadge /> <span className="ml-1">Демо-форма: данные никуда не отправляются и нигде не сохраняются.</span></p>
      </div>

      {sent ? (
        <div className="py-6 text-center">
          <CheckCircle2 className="mx-auto mb-3 text-ink-950" size={44} />
          <p className="text-lg font-bold">Так выглядела бы успешная отправка</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">
            В рабочей версии заявка уйдёт менеджеру магазина (e-mail, CRM или мессенджер — решает владелец). Сейчас ничего не отправлено.
          </p>
          <button onClick={close} className="mt-6 rounded-field bg-ink-950 px-6 py-3 font-bold text-white transition hover:bg-ink-800">Закрыть</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <label htmlFor="lead-name" className="mb-1.5 block text-sm font-semibold">Имя</label>
            <input id="lead-name" name="name" autoComplete="name" className={field} aria-invalid={!!errors.name} />
            {errors.name && <p className="mt-1 text-sm text-red-600">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="lead-phone" className="mb-1.5 block text-sm font-semibold">Телефон</label>
            <input id="lead-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7" className={field} aria-invalid={!!errors.phone} />
            {errors.phone && <p className="mt-1 text-sm text-red-600">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="lead-car" className="mb-1.5 block text-sm font-semibold">VIN, артикул или автомобиль</label>
            <input id="lead-car" name="car" defaultValue={topic?.prefill} key={topic?.prefill} className={`${field} font-mono`} />
          </div>
          <div>
            <label htmlFor="lead-comment" className="mb-1.5 block text-sm font-semibold">Комментарий</label>
            <textarea id="lead-comment" name="comment" rows={3} className={field} />
          </div>
          <button type="submit" className="w-full rounded-field bg-amaxi-400 px-6 py-3.5 font-extrabold text-ink-950 transition hover:bg-amaxi-500">
            Отправить (демо)
          </button>
        </form>
      )}
    </Modal>
  )
}
