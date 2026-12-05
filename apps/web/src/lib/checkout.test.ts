import { describe, expect, it } from 'vitest'
import { EMPTY_FORM, TEST_CONTACT, findAvailabilityIssues, formatPhone, normalizePhone, validateCheckout, type CheckoutForm } from './checkout'

const ok: CheckoutForm = { ...EMPTY_FORM, name: TEST_CONTACT.name, phone: TEST_CONTACT.phone, fulfillment: 'pickup', consent: true }

describe('телефон', () => {
  it('принимает российские форматы', () => {
    for (const p of ['+7 (900) 000-00-00', '8 900 000 00 00', '79000000000', '9000000000'])
      expect(normalizePhone(p)).toBe('+79000000000')
  })
  it('отклоняет короткие, длинные и чужие номера', () => {
    for (const p of ['', '123', '+7 900 000', '+1 202 555 0100', '+7 (100) 000-00-00', '890000000001'])
      expect(normalizePhone(p)).toBeNull()
  })
  it('форматирует корректный номер и не трогает некорректный', () => {
    expect(formatPhone('89001234567')).toBe('+7 (900) 123-45-67')
    expect(formatPhone('12')).toBe('12')
  })
})

describe('проверка формы оформления', () => {
  it('пустая форма - ошибки во всех обязательных полях', () => {
    const e = validateCheckout(EMPTY_FORM)
    expect(Object.keys(e).sort()).toEqual(['consent', 'fulfillment', 'name', 'phone'])
  })
  it('самовывоз не требует адреса', () => {
    expect(validateCheckout(ok)).toEqual({})
  })
  it('доставка требует адрес', () => {
    expect(validateCheckout({ ...ok, fulfillment: 'delivery' }).address).toBe('Укажите адрес доставки')
    expect(validateCheckout({ ...ok, fulfillment: 'delivery', address: 'ул. 1' }).address).toMatch(/короткий/)
    expect(validateCheckout({ ...ok, fulfillment: 'delivery', address: '1234567890 12' }).address).toBeDefined()
    expect(validateCheckout({ ...ok, fulfillment: 'delivery', address: TEST_CONTACT.address })).toEqual({})
  })
  it('проверяет имя и длину комментария', () => {
    expect(validateCheckout({ ...ok, name: 'А' }).name).toBeDefined()
    expect(validateCheckout({ ...ok, name: '<script>' }).name).toBeDefined()
    expect(validateCheckout({ ...ok, name: '   ' }).name).toBe('Укажите имя')
    expect(validateCheckout({ ...ok, comment: 'x'.repeat(501) }).comment).toBeDefined()
    expect(validateCheckout({ ...ok, comment: 'x'.repeat(500) })).toEqual({})
  })
})

describe('наличие перед оформлением', () => {
  const avail: Record<string, number> = { a: 5, b: 0 }
  const names: Record<string, string> = { a: 'Фильтр', b: 'Диск' }
  const check = (lines: { productId: string; qty: number }[]) => findAvailabilityIssues(lines, (id) => avail[id] ?? 0, (id) => names[id])

  it('без проблем, если хватает', () => {
    expect(check([{ productId: 'a', qty: 5 }])).toEqual([])
  })
  it('находит превышение, отсутствие и снятые товары', () => {
    expect(check([{ productId: 'a', qty: 6 }, { productId: 'b', qty: 1 }, { productId: 'gone', qty: 1 }])).toEqual([
      { productId: 'a', name: 'Фильтр', requested: 6, available: 5 },
      { productId: 'b', name: 'Диск', requested: 1, available: 0 },
      { productId: 'gone', name: 'Товар больше не продаётся', requested: 1, available: 0 },
    ])
  })
  it('отклоняет нецелое и нулевое количество', () => {
    expect(check([{ productId: 'a', qty: 1.5 }, { productId: 'a', qty: 0 }])).toHaveLength(2)
  })
})
