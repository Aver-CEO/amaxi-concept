/**
 * Телефон: нормализация, форматирование и маска ввода для российских номеров.
 * Чистые функции без браузера, общие для всех форм сайта.
 */

/** Российский номер в виде «+7XXXXXXXXXX» или null. Принимает 8…, +7…, 7… и 10 цифр без кода. */
export function normalizePhone(raw: string): string | null {
  const d = raw.replace(/\D/g, '')
  let n: string
  if (d.length === 11 && (d[0] === '7' || d[0] === '8')) n = d.slice(1)
  else if (d.length === 10) n = d
  else return null
  if (!/^[3-9]/.test(n)) return null // коды российских номеров начинаются с 3-9
  return `+7${n}`
}

/** Полный номер в вид «+7 (900) 123-45-67». Неполный или чужой ввод возвращается как есть. */
export function formatPhone(raw: string): string {
  const p = normalizePhone(raw)
  if (!p) return raw
  const n = p.slice(2)
  return `+7 (${n.slice(0, 3)}) ${n.slice(3, 6)}-${n.slice(6, 8)}-${n.slice(8)}`
}

/**
 * Маска при наборе: из любого ввода строит «+7 (XXX) XXX-XX-XX» по мере появления цифр.
 * Ведущие 7 или 8 считаются кодом страны. Пустой ввод даёт пустую строку, чтобы поле можно было очистить.
 */
export function maskPhone(raw: string): string {
  let d = raw.replace(/\D/g, '')
  if (!d) return ''
  if (d[0] === '7' || d[0] === '8') d = d.slice(1)
  d = d.slice(0, 10)
  let out = '+7'
  if (d.length) out += ` (${d.slice(0, 3)}`
  if (d.length >= 3) out += ')'
  if (d.length > 3) out += ` ${d.slice(3, 6)}`
  if (d.length > 6) out += `-${d.slice(6, 8)}`
  if (d.length > 8) out += `-${d.slice(8, 10)}`
  return out
}

/** Номер набран полностью и похож на российский. */
export const isPhoneComplete = (raw: string) => normalizePhone(raw) !== null

/**
 * Обработчик ввода в поле с маской. Если пользователь стёр только разделитель
 * (скобку, пробел или дефис), вместе с ним убирается последняя цифра, иначе Backspace «застревает».
 */
export function maskPhoneInput(prev: string, next: string): string {
  const digits = (s: string) => s.replace(/\D/g, '')
  if (next.length < prev.length && digits(next) === digits(prev)) return maskPhone(digits(next).slice(0, -1))
  return maskPhone(next)
}
