import { describe, expect, it } from 'vitest'
import { formatPhone, isPhoneComplete, maskPhone, maskPhoneInput, normalizePhone } from './phone'

describe('normalizePhone', () => {
  it('принимает разные записи одного номера', () => {
    for (const p of ['89001234567', '+7 900 123-45-67', '7(900)1234567', '9001234567'])
      expect(normalizePhone(p)).toBe('+79001234567')
  })
  it('отбрасывает короткие, длинные и не российские номера', () => {
    for (const p of ['', '123', '+1 900 123 45 67 8', '1001234567', '+44 20 7946 0958'])
      expect(normalizePhone(p)).toBeNull()
  })
})

describe('formatPhone', () => {
  it('форматирует полный номер', () => expect(formatPhone('89001234567')).toBe('+7 (900) 123-45-67'))
  it('неполный оставляет как есть', () => expect(formatPhone('900')).toBe('900'))
})

describe('maskPhone', () => {
  it('строит маску по мере набора', () => {
    expect(maskPhone('')).toBe('')
    expect(maskPhone('9')).toBe('+7 (9')
    expect(maskPhone('900')).toBe('+7 (900)')
    expect(maskPhone('9001')).toBe('+7 (900) 1')
    expect(maskPhone('9001234')).toBe('+7 (900) 123-4')
    expect(maskPhone('900123456')).toBe('+7 (900) 123-45-6')
    expect(maskPhone('9001234567')).toBe('+7 (900) 123-45-67')
  })
  it('понимает код 8 и +7, лишние цифры обрезает', () => {
    expect(maskPhone('8')).toBe('+7')
    expect(maskPhone('8900')).toBe('+7 (900)')
    expect(maskPhone('+7 (900) 123-45-6789')).toBe('+7 (900) 123-45-67')
  })
  it('повторное применение ничего не меняет', () => {
    const m = maskPhone('89001234567')
    expect(maskPhone(m)).toBe(m)
    expect(maskPhone(maskPhone('+7 (90'))).toBe('+7 (90')
  })
  it('полный номер после маски проходит проверку', () => {
    expect(isPhoneComplete(maskPhone('9001234567'))).toBe(true)
    expect(isPhoneComplete(maskPhone('900123'))).toBe(false)
  })
})

describe('maskPhoneInput', () => {
  it('Backspace по разделителю стирает цифру', () => {
    expect(maskPhoneInput('+7 (900)', '+7 (900')).toBe('+7 (90')
    expect(maskPhoneInput('+7 (900) 123-4', '+7 (900) 123-')).toBe('+7 (900) 123')
  })
  it('обычный ввод просто маскируется', () => {
    expect(maskPhoneInput('+7 (90', '+7 (900')).toBe('+7 (900)')
    expect(maskPhoneInput('', '8 900 123 45 67')).toBe('+7 (900) 123-45-67')
  })
})
