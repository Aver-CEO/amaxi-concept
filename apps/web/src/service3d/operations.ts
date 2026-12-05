import type { ZoneId } from './config'
import type { Operation, OperationContext } from './operations/geometry'

const loaders = {
  glass: () => import('./operations/glass'),
  electric: () => import('./operations/electric'),
  body: () => import('./operations/body'),
  ac: () => import('./operations/ac'),
  tuning: () => import('./operations/tuning'),
} satisfies Partial<Record<ZoneId, () => Promise<{ default: (context: OperationContext) => Operation }>>>

export type ExtraZone = keyof typeof loaders
export const isExtraZone = (zone: ZoneId | null): zone is ExtraZone => zone !== null && Object.hasOwn(loaders,zone)
export const loadOperation = (zone: ExtraZone) => loaders[zone]()
