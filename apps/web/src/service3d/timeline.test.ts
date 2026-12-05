import { describe, expect, it } from 'vitest'
import type { ZoneId } from './config'
import { actionAmount, directorShade, glowLevels, maintenancePose, initialDirector, isSettled, stepDirector, type DirectorState } from './timeline'

const run = (s: DirectorState, target: ZoneId | null, seconds: number, dt = 1 / 60) => {
  const trace: DirectorState[] = []
  for (let t = 0; t < seconds; t += dt) { s = stepDirector(s, target, dt); trace.push(s) }
  return { s, trace }
}

describe('режиссёр сцены автосервиса', () => {
  it('сначала подлетает камера, потом снимается колесо', () => {
    const { s, trace } = run(initialDirector(), 'locksmith', 10)
    expect(isSettled(s, 'locksmith')).toBe(true)
    // пока камера в пути, детали не двигаются
    expect(trace.filter((x) => x.cam < 1).every((x) => x.u === 0)).toBe(true)
  })

  it('при смене услуги детали прежнего узла возвращаются раньше, чем камера улетает', () => {
    const shown = run(initialDirector(), 'locksmith', 10).s
    const { s, trace } = run(shown, 'body', 12)
    expect(isSettled(s, 'body')).toBe(true)
    const firstBody = trace.findIndex((x) => x.shown === 'body')
    // До скрытой сборки прежняя поза остаётся стабильной.
    expect(trace[firstBody - 1].u).toBe(shown.u)
    expect(directorShade(trace[firstBody - 1])).toBe(1)
    expect(trace[firstBody - 1].shown).toBe('locksmith')
    // новый перелёт камеры начинается с нуля
    expect(trace[firstBody].cam).toBe(0)
    expect(trace[firstBody].leg).toBe(shown.leg + 1)
  })

  it('при быстрой смене обратно на прежний узел сначала завершает сборку', () => {
    const opened = run(initialDirector(), 'locksmith', 10).s
    const returning = stepDirector(opened, 'body', 1 / 60)
    const { trace, s } = run(returning, 'locksmith', 14)
    const reset = trace.findIndex(state => state.u === 0)
    expect(reset).toBeGreaterThan(0)
    expect(trace.slice(0, reset).every(state => state.transition === 'cover')).toBe(true)
    expect(isSettled(s, 'locksmith')).toBe(true)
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
    const end = run(initialDirector(), 'locksmith', 10).s
    const g = glowLevels(end, 'locksmith', true)
    expect(g.reveal).toBe(1)
    expect(g.part).toBeLessThan(0.3)
    expect(glowLevels(end, 'body', false)).toEqual({ part: 0, reveal: 0 })
  })

  it('ограничивает прогресс окна на обоих концах', () => {
    expect(actionAmount(0, [0.25, 0.8])).toBe(0)
    expect(actionAmount(1, [0.25, 0.8])).toBe(1)
    expect(actionAmount(0.525, [0.25, 0.8])).toBeCloseTo(0.5)
  })
})

it('freezes maintenance mid-step and commits the assembled pose behind the cover', () => {
  const mid = run(initialDirector(), 'maintenance', 4).s
  const { s, trace } = run(mid, null, 1.3)
  const previous = trace.filter(frame => frame.shown === 'maintenance')
  expect(previous.length).toBeGreaterThan(0)
  expect(previous.every(frame => frame.u === mid.u && frame.cam === mid.cam)).toBe(true)
  expect(directorShade(previous.at(-1)!)).toBe(1)
  expect(isSettled(s, null)).toBe(true)
})

it('selects the final maintenance pose immediately with reduced motion', () => {
  expect(isSettled(stepDirector(initialDirector(), 'maintenance', 1 / 60, true), 'maintenance')).toBe(true)
})

it('moves the trolley during the camera leg and retracts it before honoring the last choice', () => {
  const arriving = run(initialDirector(), 'locksmith', .4).s
  expect(arriving.cam).toBeLessThan(1)
  expect(arriving.u).toBe(0)
  expect(arriving.cart).toBeGreaterThan(0)
  const interrupted = stepDirector(arriving, 'maintenance', 1 / 60)
  expect(interrupted.shown).toBe('locksmith')
  expect(interrupted.transition).toBe('cover')
  const { s, trace } = run(interrupted, null, 2)
  expect(trace.every(frame => frame.shown !== 'maintenance')).toBe(true)
  expect(isSettled(s, null)).toBe(true)
})

it('keeps maintenance beats monotonic and preserves their endpoints', () => {
  const poses = Array.from({ length: 101 }, (_, i) => maintenancePose(i / 100))
  expect(poses[0]).toBe(0)
  expect(poses.at(-1)).toBe(1)
  expect(poses.every((pose, i) => i === 0 || pose >= poses[i - 1])).toBe(true)
})

it('returns new operations before the latest chosen service starts', () => {
  const glass = run(initialDirector(), 'glass', 8).s
  const returning = stepDirector(glass, 'electric', 1 / 60)
  expect(returning.u).toBe(1)
  const { s, trace } = run(returning, 'ac', 12)
  expect(trace.some(frame => frame.shown === 'electric')).toBe(false)
  expect(isSettled(s, 'ac')).toBe(true)
  const firstAC = trace.findIndex(frame => frame.shown === 'ac')
  expect(trace[firstAC - 1].u).toBe(1)
  expect(directorShade(trace[firstAC])).toBe(1)
})

it('commits only the third choice during the covered switch', () => {
  const glass = run(initialDirector(), 'glass', 3).s
  const first = run(glass, 'maintenance', .075)
  const second = run(first.s, 'body', .075)
  const last = run(second.s, 'locksmith', 1)
  const trace = [...first.trace, ...second.trace, ...last.trace]
  expect(trace.every(frame => frame.shown === 'glass' || frame.shown === 'locksmith')).toBe(true)
  expect(trace.filter(frame => frame.shown === 'glass').every(frame => frame.u === glass.u)).toBe(true)
  expect(last.s.shown).toBe('locksmith')
})

it('settles on assembled overview while the requested model is unavailable', () => {
  const glass = run(initialDirector(), 'glass', 3).s
  const waiting = run(glass, null, 1).s
  expect(isSettled(waiting, null)).toBe(true)
  expect(waiting.u).toBe(0)
  expect(directorShade(waiting)).toBe(0)
  expect(run(waiting,'ac',.2).s.shown).toBe('ac')
})
