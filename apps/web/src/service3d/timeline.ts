import { CAMERA_SECONDS, ZONES, type ZoneId } from './config'

/** A covered cut commits the latest selection without reversing service actions. */
export type DirectorState = {
  shown: ZoneId | null
  u: number
  cam: number
  leg: number
  cart?: number
  transition?: 'cover' | 'reveal'
  fade?: number
}

const COVER_SECONDS = .32
const COVER_HOLD_SECONDS = .10
const REVEAL_SECONDS = .36

export const initialDirector = (): DirectorState => ({ shown: null, u: 0, cam: 1, leg: 0 })

const durationOf = (id: ZoneId | null) => ZONES.find(z => z.id === id)?.model?.duration ?? .6

export function stepDirector(s: DirectorState, target: ZoneId | null, dt: number, reduced = false): DirectorState {
  if (reduced) {
    if (isSettled(s,target)) return s
    return {shown:target,u:target?1:0,cart:target?1:0,cam:1,leg:s.leg+1}
  }
  if (s.transition === 'cover') {
    const fade = (s.fade ?? 0) + dt
    if (fade < COVER_SECONDS + COVER_HOLD_SECONDS) return {...s,fade}
    return {shown:target,u:0,cam:target?0:1,leg:s.leg+1,transition:'reveal',fade:REVEAL_SECONDS}
  }
  if (s.shown !== target) {
    if (s.shown || s.transition === 'reveal') {
      const fade = s.transition === 'reveal' ? (s.fade ?? 0) / REVEAL_SECONDS * COVER_SECONDS : 0
      return {...s,transition:'cover',fade}
    }
    return {shown:target,u:0,cam:0,leg:s.leg+1}
  }
  const cart = s.shown === 'locksmith' || s.shown === 'maintenance'
    ? Math.min(1,(s.cart ?? 0)+dt/.92)
    : 0
  const cam = Math.min(1,s.cam+dt/CAMERA_SECONDS)
  if (s.transition === 'reveal') {
    const fade = Math.max(0,(s.fade ?? 0)-dt)
    return {...s,cam,cart,fade,transition:fade>0?'reveal':undefined}
  }
  if (s.cam < 1) return {...s,cam,cart}
  if (s.shown && s.u < 1) return {...s,cart,u:Math.min(1,s.u+dt/durationOf(s.shown))}
  return s
}

export const directorShade = (s: DirectorState) => s.transition === 'cover'
  ? smooth((s.fade ?? 0)/COVER_SECONDS)
  : s.transition === 'reveal' ? smooth((s.fade ?? 0)/REVEAL_SECONDS) : 0

const MAINTENANCE_BEATS = [
  [0, 0], [.13, .15], [.25, .28], [.47, .47], [.54, .575],
  [.69, .661], [.87, .839], [1, 1],
] as const

export function maintenancePose(progress: number) {
  const end = MAINTENANCE_BEATS.findIndex(([time]) => progress <= time)
  if (end < 1) return progress
  const [fromTime, fromPose] = MAINTENANCE_BEATS[end - 1]
  const [toTime, toPose] = MAINTENANCE_BEATS[end]
  return fromPose + (toPose - fromPose) * (progress - fromTime) / (toTime - fromTime)
}

export function directorPhase(s: DirectorState) {
  if (s.transition) return s.transition
  if (s.cam < 1) {
    if (s.shown === 'tuning') return 'splitter-approach'
    if (s.shown === 'body' && s.cam >= .05) return 'sanding-approach'
    return (s.shown === 'electric' || s.shown === 'ac') && s.cam >= .05 ? 'hood-opening' : 'camera'
  }
  if (s.u === 1 || s.shown === null) return 'settled'
  if (s.shown === 'maintenance') {
    const pose = maintenancePose(s.u)
    if (pose < .15) return 'hood'
    if (pose < .535) return 'air-filter'
    return 'oil-filter'
  }
  if (s.shown === 'locksmith') return s.u < .245 ? 'lift' : s.u < .69 ? 'fasteners' : 'wheel'
  if (s.shown === 'tuning') {
    if (s.u < .075) return 'splitter-stock'
    if (s.u < .36) return 'splitter-lift'
    if (s.u < .57) return 'splitter-align'
    if (s.u < .67) return 'splitter-driver'
    if (s.u < .84) return 'splitter-fastening'
    return 'splitter-retreat'
  }
  if (s.shown === 'body') {
    if (s.u < .07) return 'scratch'
    if (s.u < .27) return 'sander-pickup'
    if (s.u < .51) return 'first-sanding-pass'
    if (s.u < .60) return 'sander-reposition'
    if (s.u < .84) return 'second-sanding-pass'
    return 'sander-return'
  }
  if (s.shown === 'ac') {
    if (s.u < .45) return 'low-coupler'
    if (s.u < .90) return 'high-coupler'
    return 'pressure-check'
  }
  if (s.shown === 'electric') {
    if (s.u < .105) return 'release-latch'
    if (s.u < .28) return 'disconnect'
    if (s.u < .51) return 'attach-probes'
    if (s.u < .64) return 'measure'
    return s.u < .885 ? 'reconnect' : 'light-check'
  }
  return 'operation'
}

export const isSettled = (s: DirectorState, target: ZoneId | null) =>
  !s.transition && s.shown === target && s.cam === 1 && s.u === (target ? 1 : 0)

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
