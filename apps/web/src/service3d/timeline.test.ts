import { describe, expect, it } from 'vitest'
import { ZONES, type ZoneId } from './config'
import { actionAmount, glowLevels, initialDirector, isSettled, stepDirector, type DirectorState } from './timeline'

const run = (s: DirectorState, target: ZoneId | null, seconds: number, dt = 1 / 60) => {
  const trace: DirectorState[] = []
  for (let t = 0; t < seconds; t += dt) { s = stepDirector(s, target, dt); trace.push(s) }
  return { s, trace }
}

describe('режиссёр сцены автосервиса', () => {
  it('сначала подлетает камера, потом снимается колесо', () => {
    const { s, trace } = run(initialDirector(), 'locksmith', 6)
    expect(isSettled(s, 'locksmith')).toBe(true)
    // пока камера в пути, детали не двигаются
    expect(trace.filter((x) => x.cam < 1).every((x) => x.u === 0)).toBe(true)
  })

  it('при смене услуги детали прежнего узла возвращаются раньше, чем камера улетает', () => {
    const shown = run(initialDirector(), 'locksmith', 6).s
    const { s, trace } = run(shown, 'body', 8)
    expect(isSettled(s, 'body')).toBe(true)
    const firstBody = trace.findIndex((x) => x.shown === 'body')
    // до переключения колесо полностью вернулось
    expect(trace[firstBody - 1].u).toBe(0)
    expect(trace[firstBody - 1].shown).toBe('locksmith')
    // новый перелёт камеры начинается с нуля
    expect(trace[firstBody].cam).toBe(0)
    expect(trace[firstBody].leg).toBe(shown.leg + 1)
  })

  it('сброс посреди разборки возвращает детали и камеру к общему виду', () => {
    const mid = run(initialDirector(), 'locksmith', 2.2).s
    expect(mid.u).toBeGreaterThan(0)
    expect(mid.u).toBeLessThan(1)
    const { s } = run(mid, null, 4)
    expect(isSettled(s, null)).toBe(true)
    expect(s.u).toBe(0)
  })

  it('без анимации (prefers-reduced-motion) состояние меняется сразу', () => {
    const s = stepDirector(initialDirector(), 'glass', 1 / 60, true)
    expect(isSettled(s, 'glass')).toBe(true)
  })

  it('подсветка переходит со снятой детали на открытый узел', () => {
    const end = run(initialDirector(), 'locksmith', 6).s
    const g = glowLevels(end, 'locksmith', true)
    expect(g.reveal).toBe(1)
    expect(g.part).toBeLessThan(0.3)
    expect(glowLevels(end, 'body', false)).toEqual({ part: 0, reveal: 0 })
  })

  it('окна действий в пределах 0…1 и действия завершаются', () => {
    for (const z of ZONES) for (const a of z.model?.actions ?? []) {
      expect(a.at[0]).toBeGreaterThanOrEqual(0)
      expect(a.at[1]).toBeLessThanOrEqual(1)
      expect(a.at[0]).toBeLessThan(a.at[1])
      expect(actionAmount(1, a.at)).toBe(1)
      expect(actionAmount(0, a.at)).toBe(0)
    }
  })
})
