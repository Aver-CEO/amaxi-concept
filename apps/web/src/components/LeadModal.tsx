import { useRef, useState, type FormEvent } from 'react'
import { IconPhone, IconWhatsApp } from './icons'
import { Modal } from './ui'
import { CONTACTS } from '../data/content'
import { TEST_CONTACT } from '../lib/checkout'
import { Link } from '../lib/route'
import { newRequestKey, requestsStore } from '../lib/requests'
import { isHoneypotFilled } from '../lib/antispam'
import { normalizePhone } from '../lib/phone'
import { ConsentText, Honeypot, onPhoneInput } from './FormParts'

export type LeadTopic = { title: string; prefill?: string } | null

function FieldError({ id, msg }: { id: string; msg?: string }) {
  return msg ? <p id={id} className="mt-1.5 text-sm font-medium text-red-600">{msg}</p> : null
}

export default function LeadModal({ topic, onClose }: { topic: LeadTopic; onClose: () => void }) {
  const [sent, setSent] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saveError, setSaveError] = useState<string | null>(null)
  const requestKey = useRef(newRequestKey())
  const formRef = useRef<HTMLFormElement>(null)

  const close = () => { setSent(null); setErrors({}); setSaveError(null); requestKey.current = newRequestKey(); onClose() }

  const fillTest = () => {
    const f = formRef.current
    if (!f) return
    ;(f.elements.namedItem('name') as HTMLInputElement).value = TEST_CONTACT.name
    ;(f.elements.namedItem('phone') as HTMLInputElement).value = TEST_CONTACT.phone
    setErrors({})
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (isHoneypotFilled(e.currentTarget)) return // бот: молча игнорируем
    const d = new FormData(e.currentTarget)
    const errs: Record<string, string> = {}
    if (!String(d.get('name') ?? '').trim()) errs.name = 'Укажите имя'
    if (!normalizePhone(String(d.get('phone') ?? ''))) errs.phone = 'Введите номер в формате +7 (900) 000-00-00'
    const query = String(d.get('car') ?? '').trim(), comment = String(d.get('comment') ?? '').trim()
    if (!query && !comment) errs.car = 'Укажите VIN, артикул, автомобиль или опишите, что нужно'
    if (d.get('consent') !== 'on') errs.consent = 'Нужно согласие на обработку персональных данных'
    setErrors(errs)
    if (Object.keys(errs).length) return
    // Сохраняется только в этом браузере: телефон не сохраняется, имя первой буквой, в тексте скрываются телефоны и e-mail.
    const res = requestsStore.submit({ kind: 'parts', requestKey: requestKey.current, query, comment, clientName: String(d.get('name') ?? '') })
    if (!res.ok) { setSaveError(res.error); return }
    setSaveError(null)
    setSent(res.request.number)
  }

  return (
    <Modal open={!!topic} onClose={close} title={topic?.title ?? ''}>
      {sent !== null ? (
        <div className="py-4 text-center">
          <p className="text-lg font-bold" data-testid="lead-sent">Демо-заявка <span className="num">{sent}</span> сохранена</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-600">
            Она хранится только в этом браузере и в магазин не отправлена. Чтобы связаться с магазином сейчас, позвоните или напишите в WhatsApp.
          </p>
          <Link href="/account" onClick={close} className="mt-3 inline-block text-sm font-semibold underline underline-offset-4">Мои заявки</Link>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <a href={CONTACTS.phoneHref} className="btn btn-primary"><IconPhone size={17} /> <span className="num">{CONTACTS.phoneDisplay}</span></a>
            <a href={CONTACTS.whatsappHref} target="_blank" rel="noreferrer noopener" className="btn btn-outline"><IconWhatsApp size={17} /> WhatsApp</a>
          </div>
          <button onClick={close} className="mt-4 text-sm font-semibold underline underline-offset-4 hover:text-ink-600">Закрыть</button>
        </div>
      ) : (
        <form ref={formRef} onSubmit={submit} noValidate className="relative space-y-4">
          <Honeypot />
          <p className="text-sm text-ink-600">Опишите, что нужно подобрать. Специалист сверит применимость по VIN или данным автомобиля.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="lead-name" className="mb-1.5 block text-sm font-semibold">Имя</label>
              <input id="lead-name" name="name" autoComplete="name" className="field" aria-invalid={!!errors.name} aria-describedby={errors.name ? 'lead-name-err' : undefined} />
              <FieldError id="lead-name-err" msg={errors.name} />
            </div>
            <div>
              <label htmlFor="lead-phone" className="mb-1.5 block text-sm font-semibold">Телефон</label>
              <input id="lead-phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="+7 (900) 000-00-00" maxLength={18} onInput={onPhoneInput} className="field num" aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'lead-phone-err' : undefined} />
              <FieldError id="lead-phone-err" msg={errors.phone} />
            </div>
          </div>
          <div>
            <label htmlFor="lead-car" className="mb-1.5 block text-sm font-semibold">VIN, артикул или автомобиль</label>
            <input id="lead-car" name="car" defaultValue={topic?.prefill} key={topic?.prefill} maxLength={200} className="field" aria-invalid={!!errors.car} aria-describedby={errors.car ? 'lead-car-err' : undefined} />
            <FieldError id="lead-car-err" msg={errors.car} />
          </div>
          <div>
            <label htmlFor="lead-comment" className="mb-1.5 block text-sm font-semibold">Комментарий</label>
            <textarea id="lead-comment" name="comment" rows={3} maxLength={500} className="field h-auto py-3" />
          </div>
          <p className="rounded-field bg-amaxi-50 p-3 text-[13px] text-ink-800">
            Демо-заявка сохранится только в этом браузере и никуда не отправится. Телефон не сохраняется, имя хранится только первой буквой. Не вводите настоящие данные. <button type="button" onClick={fillTest} className="font-bold underline underline-offset-4 transition-colors duration-150 hover:text-ink-600">Подставить тестовые</button>
          </p>
          <div>
            <label className="flex cursor-pointer items-start gap-3 text-sm">
              <input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0 accent-ink-950" aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'lead-consent-err' : undefined} />
              <ConsentText onNavigate={close} />
            </label>
            <FieldError id="lead-consent-err" msg={errors.consent} />
          </div>
          {saveError && <p role="alert" className="text-sm font-medium text-red-600">{saveError}</p>}
          <button type="submit" className="btn btn-primary h-13 w-full text-base">Отправить заявку</button>
        </form>
      )}
    </Modal>
  )
}
