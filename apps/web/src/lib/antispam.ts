/**
 * Простая защита форм от ботов: скрытое поле-ловушка «company».
 * Человек его не видит и не заполняет, бот обычно заполняет все поля подряд.
 */
export const HONEYPOT_NAME = 'company'

/** true, если ловушка заполнена: такую отправку молча игнорируем. */
export function isHoneypotFilled(form: HTMLFormElement | null): boolean {
  const el = form?.elements.namedItem(HONEYPOT_NAME)
  return el instanceof HTMLInputElement && el.value.trim() !== ''
}
