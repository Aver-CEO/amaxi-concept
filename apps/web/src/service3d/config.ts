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

export type ZoneId = 'maintenance' | 'locksmith' | 'glass' | 'electric' | 'ac' | 'body' | 'tuning'

/** Контур зоны на фото (координаты в пикселях кадра PHOTO.width × PHOTO.height). */
export type PhotoShape =
  | { kind: 'circle'; cx: number; cy: number; r: number }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rotate?: number }
  | { kind: 'poly'; points: [number, number][] }

/**
 * Фото автомобиля для первого экрана автосервиса (пока нет 3D-модели).
 * Unsplash, автор Samuele Errico Piccarini — https://unsplash.com/photos/black-sedan-FMbWFDiVRPs
 * (Unsplash License; подробности — docs/ASSETS.md). Кадр 1880×950 вырезан из 2000×1250 со смещением (60, 300).
 * Если фото заменить, контуры и точки в ZONES[].photo нужно перерисовать под новый кадр.
 */
export const PHOTO = { width: 1880, height: 950, base: '/service/service-car' }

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
  /** Что входит в направление — только формулировки AMAXI из SERVICES, разбитые на пункты. */
  works: string[]
  /**
   * Деталь на фото (пиксели кадра PHOTO): контур вырезки, точка метки и как деталь «выдвигается» при выборе.
   * move — CSS-трансформация в процентах от размера самой вырезки; origin — точка поворота (пиксели кадра).
   * label — с какой стороны от детали показывать подпись.
   */
  photo: { spot: [number, number]; shape: PhotoShape; move: string; origin?: [number, number]; label: 'top' | 'bottom' | 'left' | 'right' }
}

export const ZONES: Zone[] = [
  {
    id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое обслуживание, замена масла и фильтров.', anchor: [1.6, 1.0, 0],
    works: ['Плановое обслуживание', 'Замена масла', 'Замена фильтров'],
    photo: {
      spot: [1400, 400], label: 'top', origin: [1170, 360], move: 'rotate(-7deg) translateY(-6%)',
      shape: { kind: 'poly', points: [[1170, 345], [1340, 368], [1500, 402], [1600, 426], [1662, 448], [1636, 462], [1470, 436], [1300, 408], [1190, 382]] },
    },
  },
  {
    id: 'locksmith', service: 'Слесарные работы', text: 'Ремонт ходовой части, тормозной системы и подвески.', anchor: [1.4, 0.36, 0.85],
    works: ['Ходовая часть', 'Тормозная система', 'Подвеска'],
    photo: { spot: [1468, 560], label: 'bottom', move: 'translate(22%, 14%) scale(1.14) rotate(40deg)', shape: { kind: 'circle', cx: 1468, cy: 560, r: 106 } },
  },
  {
    id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.', anchor: [0.55, 1.3, 0],
    works: ['Замена стёкол', 'Ремонт стёкол', 'Тонирование'],
    photo: {
      spot: [840, 290], label: 'top', move: 'translateY(-55%) scale(1.04)',
      shape: { kind: 'poly', points: [[525, 315], [600, 273], [700, 248], [820, 237], [950, 240], [1050, 260], [1120, 310], [1172, 342], [1120, 337], [845, 329], [540, 329]] },
    },
  },
  {
    id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования.', anchor: [2.2, 0.75, 0.6],
    works: ['Диагностика электрооборудования', 'Ремонт электрооборудования'],
    photo: { spot: [1640, 446], label: 'top', move: 'translate(55%, -90%) scale(1.6)', shape: { kind: 'ellipse', cx: 1654, cy: 445, rx: 72, ry: 28 } },
  },
  {
    id: 'ac', service: 'Обслуживание кондиционера', text: 'Диагностика и обслуживание климатической системы.', anchor: [2.3, 0.45, 0],
    works: ['Диагностика климатической системы', 'Обслуживание кондиционера'],
    photo: { spot: [1690, 528], label: 'bottom', move: 'translate(60%, 25%) scale(1.35)', shape: { kind: 'ellipse', cx: 1698, cy: 526, rx: 62, ry: 42 } },
  },
  {
    id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.', anchor: [-0.6, 0.7, 0.9],
    works: ['Ремонт кузовных элементов', 'Окраска'],
    photo: {
      spot: [840, 430], label: 'bottom', move: 'translateY(-10%) scale(1.07)',
      shape: { kind: 'poly', points: [[500, 342], [1120, 347], [1170, 392], [1180, 500], [585, 500], [545, 462], [500, 405]] },
    },
  },
  {
    id: 'tuning', service: 'Тюнинг', text: 'Доработка автомобиля и установка дополнительного оборудования.', anchor: [-1.4, 0.36, 0.85],
    works: ['Доработка автомобиля', 'Установка дополнительного оборудования'],
    photo: { spot: [470, 555], label: 'bottom', move: 'translate(-22%, 14%) scale(1.14) rotate(-40deg)', shape: { kind: 'circle', cx: 470, cy: 555, r: 106 } },
  },
]

/** Геометрия кадра для сцен с фото (колёса — для вращения при въезде, линия земли — для пола и тени). */
export const PHOTO_CAR = {
  wheels: [{ cx: 470, cy: 555, r: 106 }, { cx: 1468, cy: 560, r: 106 }],
  groundY: 664,
  headlight: [1650, 446] as [number, number],
  /** Видимая часть автомобиля по горизонтали (от заднего бампера до переднего). */
  bodyX: [128, 1712] as [number, number],
}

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
