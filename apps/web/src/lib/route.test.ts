import { describe, expect, it } from 'vitest'
import { safeDecode } from './route'

describe('safeDecode', () => {
  it('декодирует корректные адреса', () => {
    expect(safeDecode('t1015')).toBe('t1015')
    expect(safeDecode('%D0%A4')).toBe('Ф')
  })
  it('не бросает исключение на битом адресе', () => {
    expect(safeDecode('%E0%A4%A')).toBe('%E0%A4%A')
    expect(safeDecode('%')).toBe('%')
  })
})
