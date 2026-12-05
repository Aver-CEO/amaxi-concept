/** Mercedes-Benz W212 by Black Snow, CC BY 4.0. See docs/SERVICE_MERCEDES.md. */
export const CAR_MODEL_URL = import.meta.env.BASE_URL + 'models/service-mercedes-w212.glb'
export const SERVICE_POSTER = import.meta.env.BASE_URL + 'service/mercedes-w212.webp'
export const MERCEDES_SOURCE = 'https://sketchfab.com/3d-models/mersedes-benz-e-class-w212-820387a848a8449eb6565ff35e74388a'

export type ZoneId = 'locksmith' | 'maintenance' | 'glass' | 'electric' | 'body' | 'ac' | 'tuning'

type Vec3 = [number, number, number]

export type Zone = {
  id: ZoneId
  service: string
  text: string
  works: string[]
  model: null | {
    duration: number
    camera: { position: Vec3; target: Vec3 }
    caption: string
  }
}

/** Normalized scene coordinates: +Z nose, +X service side, +Y up. */
export const OVERVIEW = { position: [4.35, 1.94, 5.05] as Vec3, target: [0, 0.56, 0] as Vec3 }
export const CAMERA_SECONDS = .68

export const ZONES: Zone[] = [
  {
    id: 'locksmith', service: 'Слесарные работы', text: 'Ремонт ходовой части, тормозной системы и подвески.',
    works: ['Ходовая часть', 'Тормозная система', 'Подвеска'],
    model: {
      duration: 5.45,
      camera: { position: [4.2, 1.38, 2.45], target: [1.0, 0.57, 1.54] },
      caption: 'Переднее колесо снято. Видны ступица, тормозной диск, суппорт и стойка подвески.',
    },
  },
  {
    id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое обслуживание, замена масла и фильтров.',
    works: ['Плановое обслуживание', 'Замена масла', 'Замена фильтров'],
    model: {
      duration: 8.35,
      camera: { position: [2.65, 2.82, 4.16], target: [.42, .72, 1.97] },
      caption: 'Воздушный фильтр и картридж масляного фильтра заменены. Крышки установлены. Компоновка демонстрационная.',
    },
  },
  {
    id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.',
    works: ['Замена стёкол', 'Ремонт стёкол', 'Тонирование'], model: { duration: 6.3, camera: { position: [1.96,1.54,-1.98], target: [1.49,1.04,.40] }, caption: 'Нанесение тонировочной плёнки на боковое стекло' },
  },
  {
    id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования.',
    works: ['Диагностика электрооборудования', 'Ремонт электрооборудования'], model: { duration: 6.25, camera: { position: [2.63,2.05,3.06], target: [1.03,.85,1.82] }, caption: 'Проверка питания передней фары.' },
  },
  {
    id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.',
    works: ['Ремонт кузовных элементов', 'Окраска'], model: { duration: 6.4, camera: { position: [2.90,1.36,2.41], target: [1.12,.70,1.51] }, caption: 'Локальная шлифовка крыла перед окраской' },
  },
  {
    id: 'ac', service: 'Обслуживание кондиционера', text: 'Диагностика и обслуживание климатической системы.',
    works: ['Диагностика климатической системы', 'Обслуживание кондиционера'], model: { duration: 6.35, camera: { position: [2.92,2.44,3.76], target: [1.03,.75,1.65] }, caption: 'Подключение сервисной станции и проверка давления' },
  },
  {
    id: 'tuning', service: 'Тюнинг', text: 'Доработка автомобиля и установка дополнительного оборудования.',
    works: ['Доработка автомобиля', 'Установка дополнительного оборудования'], model: { duration: 5.8, camera: { position: [1.53, .67, 4.08], target: [.18, .33, 2.38] }, caption: 'Установка передней аэродинамической накладки' },
  },
]

/** Stable anchors for follow-up scenarios; null identifies geometry still to be built. */
export const MERCEDES_NODES = {
  locksmith: { wheel: 'FrontServiceWheel', rotor: 'FrontBrakeRotor', caliper: 'FrontBrakeCaliper', suspension: 'FrontSuspension' },
  maintenance: { hood: 'HoodHinge', engineBay: 'EngineBay', airFilter: 'AirFilterHousing', oilFilter: 'OilFilterHousing' },
  glass: { frontGlazing: 'W212_FrontGlazing', individualWindows: 'SideWindowFilm' },
  electric: { leftProjector: 'W212_HeadlampProjectorLeft', rightProjector: 'W212_HeadlampProjectorRight', wiring: 'DiagnosticConnector' },
  body: { leftDoor: 'W212_FrontDoorSkinLeft', rightDoor: 'W212_FrontDoorSkinRight', shell: 'W212_BodyShell', fender: 'DetachedW212FrontFender' },
  ac: { climateCircuit: 'RefrigerantServiceStation', servicePorts: 'DemonstrationHighLowServicePorts' },
  tuning: { frontBumper: 'W212_FrontBumperSkin', replacementParts: 'W212DemonstrationSplitter' },
} as const

export const zoneByService = (title: string) => ZONES.find((z) => z.service === title)

export type Quality = 'high' | 'lite'

/** Quality tier sets pixel ratio, shadow map and floor texture resolution. */
export function detectQuality(): Quality {
  if (typeof window === 'undefined') return 'lite'
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } }
  const narrow = window.matchMedia('(max-width: 767px)').matches
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 4 || nav.connection?.saveData === true
  return narrow || coarse || weak ? 'lite' : 'high'
}

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Проверка WebGL без three.js. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}
