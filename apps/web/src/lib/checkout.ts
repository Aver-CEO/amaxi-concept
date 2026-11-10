/**
 * Оформление демо-заявки: проверка полей и наличия. Чистые функции без браузера —
 * их же можно будет переиспользовать, когда появится серверное оформление.
 */
import type { CartLine } from './cart'

export type Fulfillment = 'pickup' | 'delivery'

export type CheckoutForm = {
  name: string
  phone: string
  fulfillment: Fulfillment | ''
  address: string
  comment: string
  consent: boolean
}

export type CheckoutField = keyof CheckoutForm
export type CheckoutErrors = Partial<Record<CheckoutField, string>>

export const LIMITS = { nameMin: 2, nameMax: 60, addressMin: 10, addressMax: 200, comment: 500 } as const

/** Порядок полей на странице: к первому ошибочному переводится фокус. */
export const FIELD_ORDER: CheckoutField[] = ['name', 'phone', 'fulfillment', 'address', 'comment', 'consent']

export const EMPTY_FORM: CheckoutForm = { name: '', phone: '', fulfillment: '', address: '', comment: '', consent: false }

/** Заведомо вымышленные данные для демонстрации (номер из неиспользуемого диапазона). */
export const TEST_CONTACT = { name: 'Тест Тестов', phone: '+7 (900) 000-00-00', address: 'г. Крымск, ул. Тестовая, д. 1' } as const

const NAME_RE = /^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё' -]*$/

/** Российский номер → «+7XXXXXXXXXX» или null. Принимает 8…, +7…, 7… и 10 цифр без кода. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '')
  let n: string
  if (d.length === 11 && (d[0] === '7' || d[0] === '8')) n = d.slice(1)
  else if (d.length === 10) n = d
  else return null
  if (!/^[3-9]/.test(n)) return null // коды российских номеров начинаются с 3–9
  return `+7${n}`
}

export function formatPhone(raw: string): string {
  const p = normalizePhone(raw)
  if (!p) return raw
  const n = p.slice(2)
  return `+7 (${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6, 8)}-${n.slice(8)}`
}

export function validateCheckout(f: CheckoutForm): CheckoutErrors {
  const e: CheckoutErrors = {}
  const name = f.name.trim()
  if (!name) e.name = 'Укажите имя'
  else if (name.length < LIMITS.nameMin || name.length > LIMITS.nameMax) e.name = `Имя — от ${LIMITS.nameMin} до ${LIMITS.nameMax} символов`
  else if (!NAME_RE.test(name)) e.name = 'Имя может содержать только буквы, пробел, дефис и апостроф'

  if (!f.phone.trim()) e.phone = 'Укажите телефон'
  else if (!normalizePhone(f.phone)) e.phone = 'Введите номер в формате +7 (900) 000-00-00'

  if (f.fulfillment !== 'pickup' && f.fulfillment !== 'delivery') e.fulfillment = 'Выберите способ получения'

  if (f.fulfillment === 'delivery') {
    const a = f.address.trim()
    if (!a) e.address = 'Укажите адрес доставки'
    else if (a.length < LIMITS.addressMin) e.address = 'Адрес слишком короткий: укажите город, улицу и дом'
    else if (a.length > LIMITS.addressMax) e.address = `Адрес — не длиннее ${LIMITS.addressMax} символов`
    else if (!/\p{L}/u.test(a)) e.address = 'Укажите город, улицу и дом'
  }

  if (f.comment.trim().length > LIMITS.comment) e.comment = `Комментарий — не длиннее ${LIMITS.comment} символов`
  if (!f.consent) e.consent = 'Нужно согласие на обработку персональных данных'
  return e
}

export type AvailabilityIssue = { productId: string; name: string; requested: number; available: number }

/** Строки корзины, которые нельзя оформить в запрошенном количестве. */
export function findAvailabilityIssues(
  lines: CartLine[],
  availableOf: (id: string) => number,
  nameOf: (id: string) => string | undefined,
): AvailabilityIssue[] {
  const issues: AvailabilityIssue[] = []
  for (const l of lines) {
    const name = nameOf(l.productId)
    const available = name === undefined ? 0 : Math.max(0, availableOf(l.productId))
    if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > available)
      issues.push({ productId: l.productId, name: name ?? 'Товар больше не продаётся', requested: l.qty, available })
  }
  return issues
}
