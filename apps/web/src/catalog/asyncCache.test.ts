import { describe, expect, it, vi } from 'vitest'
import { createAsyncCache } from './asyncCache'

const tick = () => new Promise((r) => setTimeout(r, 0))

describe('кэш асинхронных ответов', () => {
  it('ensure загружает ключ один раз и уведомляет подписчиков', async () => {
    const cache = createAsyncCache<number>(() => 'ошибка')
    const cb = vi.fn()
    cache.subscribe(cb)
    const loader = vi.fn(async () => 42)
    cache.ensure('a', loader)
    cache.ensure('a', loader)
    expect(cache.get('a')).toEqual({ status: 'loading' })
    await tick()
    expect(loader).toHaveBeenCalledTimes(1)
    expect(cache.get('a')).toEqual({ status: 'ok', data: 42 })
    expect(cb).toHaveBeenCalledTimes(2)
  })

  it('ошибка описывается, не повторяется сама и повторяется через retry', async () => {
    const cache = createAsyncCache<number>((e) => `нет: ${(e as Error).message}`)
    const bad = vi.fn(async () => { throw new Error('сеть') })
    cache.ensure('k', bad)
    await tick()
    expect(cache.get('k')).toEqual({ status: 'error', error: 'нет: сеть' })
    cache.ensure('k', bad)
    expect(bad).toHaveBeenCalledTimes(1)
    cache.retry('k', async () => 7)
    expect(cache.get('k')).toEqual({ status: 'loading' })
    await tick()
    expect(cache.get('k')).toEqual({ status: 'ok', data: 7 })
  })

  it('invalidate отменяет загрузку: устаревший ответ не применяется', async () => {
    const cache = createAsyncCache<string>(() => 'ошибка')
    let aborted = false
    cache.ensure('x', (signal) => new Promise((resolve) => {
      signal.addEventListener('abort', () => { aborted = true })
      setTimeout(() => resolve('поздно'), 5)
    }))
    cache.invalidate('x')
    expect(aborted).toBe(true)
    await new Promise((r) => setTimeout(r, 10))
    expect(cache.get('x')).toBeUndefined()
  })

  it('при повторной загрузке сохраняет прежние данные', async () => {
    const cache = createAsyncCache<number>(() => 'ошибка')
    cache.ensure('n', async () => 1)
    await tick()
    cache.retry('n', async () => { throw new Error('x') })
    expect(cache.get('n')).toEqual({ status: 'loading', data: 1 })
    await tick()
    expect(cache.get('n')).toEqual({ status: 'error', data: 1, error: 'ошибка' })
  })
})
