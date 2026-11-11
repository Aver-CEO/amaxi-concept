import { CAMERA_SECONDS, ZONES, type ZoneId } from './config'

/**
 * Режиссёр сцены автосервиса — чистая логика без three.js (покрыта тестами).
 *
 * Порядок при выборе узла: камера подлетает → деталь подсвечивается → отделяется → открывается внутренний узел.
 * При смене услуги или сбросе предыдущий сценарий не обрывается и не смешивается с новым:
 * детали сначала возвращаются на место (быстрее, чем снимались), камера остаётся у старого узла,
 * и только потом начинается перелёт к новому узлу или к общему виду.
 */
export type DirectorState = {
  /** Узел, к которому относится камера и детали (null — общий вид). */
  shown: ZoneId | null
  /** Прогресс сценария разборки 0…1. */
  u: number
  /** Прогресс текущего перелёта камеры 0…1. */
  cam: number
  /** Номер перелёта: меняется, когда камера начинает новый путь (компонент запоминает исходную позицию). */
  leg: number
}

export const REVERSE_SPEEDUP = 2.2

export const initialDirector = (): DirectorState => ({ shown: null, u: 0, cam: 1, leg: 0 })

const durationOf = (id: ZoneId | null) => ZONES.find((z) => z.id === id)?.model?.duration ?? 0.6

export function stepDirector(s: DirectorState, target: ZoneId | null, dt: number, reduced = false): DirectorState {
  if (reduced) {
    if (s.shown === target && s.cam === 1 && s.u === (target ? 1 : 0)) return s
    return { shown: target, u: target ? 1 : 0, cam: 1, leg: s.shown === target ? s.leg : s.leg + 1 }
  }
  if (s.shown !== target) {
    // сначала вернуть детали прежнего узла
    if (s.u > 0) return { ...s, u: Math.max(0, s.u - (dt * REVERSE_SPEEDUP) / durationOf(s.shown)) }
    return { shown: target, u: 0, cam: 0, leg: s.leg + 1 }
  }
  if (s.cam < 1) return { ...s, cam: Math.min(1, s.cam + dt / CAMERA_SECONDS) }
  if (s.shown && s.u < 1) return { ...s, u: Math.min(1, s.u + dt / durationOf(s.shown)) }
  return s
}

export const isSettled = (s: DirectorState, target: ZoneId | null) =>
  s.shown === target && s.cam === 1 && s.u === (target ? 1 : 0)

export const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** Плавная доля действия внутри окна at=[a,b]. */
export const actionAmount = (u: number, at: readonly [number, number]) => smooth((u - at[0]) / Math.max(1e-6, at[1] - at[0]))

/**
 * Подсветка узла: снимаемая деталь подсвечивается во время подлёта и в начале разборки,
 * а когда открывается внутренний узел, свечение переходит на него.
 */
export function glowLevels(s: DirectorState, id: ZoneId, hasReveal: boolean): { part: number; reveal: number } {
  if (s.shown !== id) return { part: 0, reveal: 0 }
  if (s.u === 0) return { part: 0.6 * smooth(s.cam), reveal: 0 }
  const rise = s.u < 0.12 ? 0.6 + (0.4 * s.u) / 0.12 : 1
  // без внутреннего узла: после начала движения подсветка стихает, чтобы деталь не выглядела перекрашенной
  if (!hasReveal) return { part: rise * (1 - 0.7 * smooth((s.u - 0.35) / 0.45)), reveal: 0 }
  return { part: rise * (1 - smooth((s.u - 0.45) / 0.3)), reveal: smooth((s.u - 0.62) / 0.3) }
}
