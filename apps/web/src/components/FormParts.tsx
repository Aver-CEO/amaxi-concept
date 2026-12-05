import type { FormEvent, ReactNode } from 'react'
import { HONEYPOT_NAME } from '../lib/antispam'
import { maskPhoneInput } from '../lib/phone'
import { Link } from '../lib/route'

/** Поле-ловушка для ботов. Убрано за экран и из порядка табуляции, скринридеры его не читают. */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute -left-[10000px] top-0 h-px w-px overflow-hidden opacity-0">
      <label>
        Компания
        <input type="text" name={HONEYPOT_NAME} tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  )
}

/** Маска телефона для неуправляемого поля: правит value прямо в DOM. */
export function onPhoneInput(e: FormEvent<HTMLInputElement>) {
  const el = e.currentTarget
  const v = maskPhoneInput(el.dataset.prev ?? '', el.value)
  el.value = v
  el.dataset.prev = v
}

/** Текст согласия со ссылками на документы. onNavigate нужен, например, чтобы закрыть модалку. */
export function ConsentText({ onNavigate }: { onNavigate?: () => void }): ReactNode {
  return (
    <span>
      Согласен на{' '}
      <Link href="/consent" onClick={onNavigate} className="font-semibold underline underline-offset-4 hover:text-ink-600">обработку персональных данных</Link>
      {' '}и принимаю{' '}
      <Link href="/privacy" onClick={onNavigate} className="font-semibold underline underline-offset-4 hover:text-ink-600">политику конфиденциальности</Link>.
    </span>
  )
}
