/**
 * Настройки 3D-сцены автосервиса. Этот файл не импортирует three.js — его можно
 * использовать в обычном коде страницы, не утяжеляя основной бандл.
 *
 * Как подключить настоящую модель из Blender — см. SERVICE_3D_PLAN.md.
 */

/**
 * Путь к финальной модели автомобиля (GLB). Пока null — показывается схематичная модель,
 * собранная из простых форм (placeholderCar.ts).
 * Положите файл в apps/web/public/models/ и укажите путь, например: '/models/service-car.glb'.
 */
export const CAR_MODEL_URL: string | null = null

/** Длина автомобиля в сцене (м). Загруженная модель масштабируется под неё. */
export const CAR_LENGTH = 4.6

export type ZoneId = 'maintenance' | 'locksmith' | 'glass' | 'electric' | 'ac' | 'body'

export type Zone = {
  id: ZoneId
  /** Должно совпадать с названием услуги в SERVICES (data/content.ts): подставляется в форму записи. */
  service: string
  /** Короткое пояснение в карточке зоны. */
  text: string
  /**
   * Точка метки в координатах автомобиля: x — вперёд, y — вверх, z — к зрителю (правый борт).
   * Если в GLB есть пустой объект «anchor_<id>», используется его позиция.
   */
  anchor: [number, number, number]
}

export const ZONES: Zone[] = [
  { id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое ТО, замена масла, фильтров и жидкостей.', anchor: [1.75, 0.92, 0] },
  { id: 'locksmith', service: 'Слесарные работы', text: 'Подвеска, рулевое управление и тормозная система.', anchor: [1.4, 0.36, 0.95] },
  { id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.', anchor: [0.75, 1.22, 0] },
  { id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования, свет.', anchor: [2.28, 0.68, 0.62] },
  { id: 'ac', service: 'Обслуживание кондиционера', text: 'Диагностика, заправка и обслуживание климатической системы.', anchor: [2.34, 0.45, 0] },
  { id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.', anchor: [-0.55, 0.68, 0.95] },
]

export const zoneByService = (title: string) => ZONES.find((z) => z.service === title)

export type Quality = 'high' | 'lite'

/** Уровень качества: слабые и мобильные устройства получают упрощённую сцену. */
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

/** Проверка WebGL без three.js: если его нет, сразу показываем статичный вариант. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null
    gl?.getExtension('WEBGL_lose_context')?.loseContext() // проверочный контекст сразу освобождаем
    return !!gl
  } catch {
    return false
  }
}
