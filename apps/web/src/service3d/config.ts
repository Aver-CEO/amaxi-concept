/**
 * Настройки интерактивной машины автосервиса. Файл не импортирует three.js — его используют
 * обычные компоненты страницы, не утяжеляя основной бандл.
 *
 * Модель: «Car Concept», © 2024 Darmstadt Graphics Group GmbH, автор модели и текстур — Eric Chadwick,
 * лицензия CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Изменено для AMAXI: удалены логотипы
 * Khronos/3D Commerce, номерной знак и эмблема руля, графитовая окраска с лаком, Draco-сжатие
 * (tools/blender/prep_car.py, export_web.py). Подробности — CINEMATIC_3D_PRODUCTION.md.
 */

/** GLB для страницы «Автосервис» (Draco-сжатие, ~1,9 МБ). */
export const CAR_MODEL_URL = '/models/service-car.glb'
/** Декодер Draco из three.js, скопирован в public/draco/ (без внешних CDN). */
export const DRACO_PATH = '/draco/'
/** Статичный рендер той же машины из Blender: заглушка до загрузки и запасной вариант без WebGL. */
export const SERVICE_POSTER = '/service/service-car-render'

export type ZoneId = 'locksmith' | 'maintenance' | 'glass' | 'electric' | 'body' | 'ac' | 'tuning'

type Vec3 = [number, number, number]

/**
 * Что происходит с моделью при выборе направления. Только реально существующие в модели детали.
 * Смещения и оси заданы в системе координат машины (нос — +Z, левый борт — +X, вверх — +Y);
 * при загрузке они пересчитываются в систему родителя детали:
 *  - move   — объект смещается на offset (метры);
 *  - rotate — объект поворачивается вокруг оси, проходящей через его собственную точку опоры (радианы).
 * at — окно действия внутри сценария разборки, доли 0…1 (действие плавно стартует и останавливается).
 */
export type PartAction =
  | { kind: 'move'; node: string; offset: Vec3; at: [number, number] }
  | { kind: 'rotate'; node: string; axis: Vec3; angle: number; at: [number, number] }

export type Zone = {
  id: ZoneId
  /** Должно совпадать с названием услуги в SERVICES (data/content.ts): подставляется в форму записи. */
  service: string
  /** Описание — только формулировки AMAXI из SERVICES. */
  text: string
  works: string[]
  /** Что показываем на модели. null — у этого направления нет отдельной детали в модели. */
  model: null | {
    /** Деталь, которую снимаем или открываем (вместе с потомками): подсвечивается в начале сценария. */
    highlight: string[]
    /** Внутренний узел, который открывается после снятия детали: подсвечивается в конце сценария. */
    reveal?: string[]
    /** Сила подсветки: крупные панели — слабее, чтобы не выглядели перекрашенными. По умолчанию 0.16. */
    glow?: number
    /** Длительность сценария после подлёта камеры, секунды. */
    duration: number
    actions: PartAction[]
    /** Камера: позиция и точка взгляда, метры. */
    camera: { position: Vec3; target: Vec3 }
    /** Что именно показано — честная подпись под сценой. */
    caption: string
  }
}

export const OVERVIEW = { position: [4.15, 1.6, 4.35] as Vec3, target: [0, 0.48, 0.1] as Vec3 }
/** Подлёт камеры к узлу (и возврат к общему виду), секунды. */
export const CAMERA_SECONDS = 1.1

/** Колесо откатывается на 0,75 м и поворачивается как при качении: угол = путь / радиус шины (0,384 м). */
const WHEEL_ROLL = 0.75 / 0.384

export const ZONES: Zone[] = [
  {
    id: 'locksmith', service: 'Слесарные работы', text: 'Ремонт ходовой части, тормозной системы и подвески.',
    works: ['Ходовая часть', 'Тормозная система', 'Подвеска'],
    model: {
      // колесо (шина + диск) снимается со ступицы вдоль оси и откатывается в сторону;
      // открываются тормозной диск и суппорт — в модели это отдельные детали
      highlight: ['Mesh_89', 'WheelFrontLRim'],
      reveal: ['WheelFrontLBrakeDisc', 'WheelFrontLBrakePad'],
      glow: 0.07, duration: 2.6,
      actions: [
        { kind: 'move', node: 'Mesh_89', offset: [0.36, 0, 0], at: [0.08, 0.42] },
        { kind: 'move', node: 'WheelFrontLRim', offset: [0.36, 0, 0], at: [0.08, 0.42] },
        { kind: 'move', node: 'Mesh_89', offset: [0.42, 0, 0.75], at: [0.45, 0.86] },
        { kind: 'move', node: 'WheelFrontLRim', offset: [0.42, 0, 0.75], at: [0.45, 0.86] },
        { kind: 'rotate', node: 'Mesh_89', axis: [1, 0, 0], angle: WHEEL_ROLL, at: [0.45, 0.86] },
        { kind: 'rotate', node: 'WheelFrontLRim', axis: [1, 0, 0], angle: WHEEL_ROLL, at: [0.45, 0.86] },
      ],
      camera: { position: [3.55, 0.95, 0.15], target: [1.4, 0.42, 1.95] },
      caption: 'Переднее колесо снято со ступицы — видны тормозной диск и суппорт',
    },
  },
  {
    id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое обслуживание, замена масла и фильтров.',
    works: ['Плановое обслуживание', 'Замена масла', 'Замена фильтров'],
    model: {
      // капот в модели — цельная передняя панель вместе с фарами, моторного отсека нет (только условный блок
      // из 60 треугольников): капот только подсвечиваем и ничего не открываем
      highlight: ['BodyHood'], glow: 0.07, duration: 0.6,
      actions: [],
      camera: { position: [2.6, 2.4, 5.0], target: [0, 0.5, 1.2] },
      caption: 'Подкапотного пространства в модели нет — показан только капот',
    },
  },
  {
    id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.',
    works: ['Замена стёкол', 'Ремонт стёкол', 'Тонирование'],
    model: {
      highlight: ['BodyWindshield', 'BodyDoorLWindow', 'BodyWindowsRearSides', 'BodyRearwindow'], glow: 0.1, duration: 1.6,
      actions: [{ kind: 'move', node: 'BodyDoorLWindow', offset: [0, -0.3, 0], at: [0.2, 0.9] }],
      camera: { position: [4.3, 1.7, 1.6], target: [0.5, 0.85, -0.1] },
      caption: 'Стёкла подсвечены, боковое стекло опускается в дверь',
    },
  },
  {
    id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования.',
    works: ['Диагностика электрооборудования', 'Ремонт электрооборудования'],
    model: {
      highlight: ['BodyHeadlights', 'BodyTaillights', 'BodyTurnsignalsRear'], duration: 0.6,
      actions: [],
      camera: { position: [2.0, 1.1, 5.5], target: [0, 0.55, 1.6] },
      caption: 'Фары и фонари — внешнее электрооборудование; проводки и блоков в модели нет',
    },
  },
  {
    id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.',
    works: ['Ремонт кузовных элементов', 'Окраска'],
    model: {
      highlight: ['BodyDoorLColor1', 'BodyDoorLColor2'], glow: 0.09, duration: 1.8,
      actions: [{ kind: 'rotate', node: 'BodyDoorLColor1', axis: [0, 1, 0], angle: -0.95, at: [0.15, 0.9] }],
      camera: { position: [4.9, 1.5, 2.2], target: [0.9, 0.6, -0.2] },
      caption: 'Левая дверь открывается на петлях: кузовная панель и обшивка двери',
    },
  },
  {
    id: 'ac', service: 'Обслуживание кондиционера', text: 'Диагностика и обслуживание климатической системы.',
    works: ['Диагностика климатической системы', 'Обслуживание кондиционера'], model: null,
  },
  {
    id: 'tuning', service: 'Тюнинг', text: 'Доработка автомобиля и установка дополнительного оборудования.',
    works: ['Доработка автомобиля', 'Установка дополнительного оборудования'], model: null,
  },
]

export const zoneByService = (title: string) => ZONES.find((z) => z.service === title)

export type Quality = 'high' | 'lite'

/** Уровень качества: телефоны и слабые устройства получают меньший DPR и без сглаживания. */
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
