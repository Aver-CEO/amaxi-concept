/**
 * Настройки 3D-сцены автосервиса. Этот файл не импортирует three.js — его можно
 * использовать в обычном коде страницы, не утяжеляя основной бандл.
 *
 * Требования к модели и порядок подключения — SERVICE_3D_ASSET_REQUIREMENTS.md.
 */

/**
 * Путь к модели автомобиля (GLB) в apps/web/public/models/.
 * null — модели нет: 3D-сцена и three.js не загружаются, показывается статичный блок направлений.
 * Пример: '/models/service-car.glb'.
 */
export const CAR_MODEL_URL: string | null = null

/**
 * Как модель лежит в файле. Сцена приводит её к виду «нос по +X, колёса на полу, длина CAR_LENGTH».
 *  - forward: куда смотрит нос автомобиля в файле (Blender по умолчанию экспортирует −Y как +Z);
 *  - extraRotationY: доворот в радианах, если после этого ракурс всё ещё не тот;
 *  - length: длина автомобиля в сцене, м (модель масштабируется под неё).
 */
export const MODEL = {
  forward: '+x' as '+x' | '-x' | '+z' | '-z',
  extraRotationY: 0,
  length: 4.6,
}

/**
 * Камера: классический ракурс 3/4 спереди-справа. Координаты в метрах,
 * автомобиль стоит в центре, нос — по +X, правый борт — по +Z.
 * position задаёт только НАПРАВЛЕНИЕ взгляда (ракурс): расстояние подбирается автоматически,
 * чтобы модель целиком помещалась в кадр на любом экране.
 */
export const CAMERA = {
  fov: 30,
  position: [5.4, 1.75, 6.4] as [number, number, number],
  /** Запас вокруг модели (по описанной сфере, она с запасом больше машины): меньше — крупнее. */
  margin: 0.85,
  target: [0, 0.62, 0] as [number, number, number],
  /** Смещение точки взгляда по X на широких экранах: слева внизу лежит карточка услуги. */
  wideShiftX: -0.9,
  /** Насколько камера реагирует на курсор (0 — не реагирует). Только мышь, без бесконечной анимации. */
  parallax: 0.25,
}

export type ZoneId = 'maintenance' | 'locksmith' | 'glass' | 'electric' | 'ac' | 'body'

export type Zone = {
  id: ZoneId
  /** Должно совпадать с названием услуги в SERVICES (data/content.ts): подставляется в форму записи. */
  service: string
  /** Короткое пояснение в карточке зоны. */
  text: string
  /**
   * Точка метки в координатах приведённой модели: x — вперёд, y — вверх, z — правый борт (к зрителю).
   * Значения ниже — ориентир для седана длиной 4,6 м; под конкретную модель их нужно уточнить:
   *  1) пустые объекты «anchor_<id>» в Blender (имеют приоритет), или
   *  2) режим подбора: в dev-сервере откройте /service?zones-debug и кликните по модели —
   *     координаты точки попадут в консоль, их можно вставить сюда.
   */
  anchor: [number, number, number]
}

export const ZONES: Zone[] = [
  { id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое ТО, замена масла, фильтров и жидкостей.', anchor: [1.6, 1.0, 0] },
  { id: 'locksmith', service: 'Слесарные работы', text: 'Подвеска, рулевое управление и тормозная система.', anchor: [1.4, 0.36, 0.85] },
  { id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.', anchor: [0.55, 1.3, 0] },
  { id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования, свет.', anchor: [2.2, 0.75, 0.6] },
  { id: 'ac', service: 'Обслуживание кондиционера', text: 'Диагностика, заправка и обслуживание климатической системы.', anchor: [2.3, 0.45, 0] },
  { id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.', anchor: [-0.6, 0.7, 0.9] },
]

export const zoneByService = (title: string) => ZONES.find((z) => z.service === title)

export type Quality = 'high' | 'lite'

/** Уровень качества: слабые и мобильные устройства получают упрощённый рендер. */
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
