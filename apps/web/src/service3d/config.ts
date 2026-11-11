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
 * Что происходит с моделью при выборе направления. Только реально существующие в модели детали:
 *  - move   — объект смещается (метры, в системе координат родителя);
 *  - rotate — объект поворачивается вокруг оси своего шарнира (радианы, ось в системе родителя).
 * Подсветка (highlight) — без движения.
 */
export type PartAction =
  | { kind: 'move'; node: string; offset: Vec3 }
  | { kind: 'rotate'; node: string; axis: Vec3; angle: number }

export type Zone = {
  id: ZoneId
  /** Должно совпадать с названием услуги в SERVICES (data/content.ts): подставляется в форму записи. */
  service: string
  /** Описание — только формулировки AMAXI из SERVICES. */
  text: string
  works: string[]
  /** Что показываем на модели. null — у этого направления нет отдельной детали в модели. */
  model: null | {
    /** Объекты, которые подсвечиваются (вместе с потомками). */
    highlight: string[]
    /** Сила подсветки: крупные панели — слабее, чтобы не выглядели перекрашенными. По умолчанию 0.16. */
    glow?: number
    actions: PartAction[]
    /** Камера: позиция и точка взгляда, метры (машина в центре, нос — +Z, левый борт — +X). */
    camera: { position: Vec3; target: Vec3 }
    /** Что именно показано — честная подпись под сценой. */
    caption: string
  }
}

export const OVERVIEW = { position: [4.9, 1.9, 5.1] as Vec3, target: [0, 0.45, 0.15] as Vec3 }

export const ZONES: Zone[] = [
  {
    id: 'locksmith', service: 'Слесарные работы', text: 'Ремонт ходовой части, тормозной системы и подвески.',
    works: ['Ходовая часть', 'Тормозная система', 'Подвеска'],
    model: {
      highlight: ['WheelFrontLBrakeDisc', 'WheelFrontLBrakePad'],
      // шина и диск колеса выходят вдоль оси — открываются тормозной диск и суппорт, которые есть в модели
      actions: [
        { kind: 'move', node: 'Mesh_89', offset: [0.62, 0, 0.1] },
        { kind: 'move', node: 'WheelFrontLRim', offset: [0.62, 0, 0.1] },
      ],
      camera: { position: [1.7, 0.75, 4.7], target: [1.15, 0.38, 1.45] },
      caption: 'Переднее колесо: шина с диском сняты, видны тормозной диск и суппорт',
    },
  },
  {
    id: 'maintenance', service: 'Техническое обслуживание', text: 'Плановое обслуживание, замена масла и фильтров.',
    works: ['Плановое обслуживание', 'Замена масла', 'Замена фильтров'],
    model: {
      // внутренние панели капота в модели закреплены на самой крышке, под ней — только условный блок:
      // поэтому крышка лишь приоткрывается и подсвечивается, «моторный отсек» не изображаем
      highlight: ['BodyHood'], glow: 0.07,
      actions: [{ kind: 'rotate', node: 'BodyHood', axis: [1, 0, 0], angle: 0.1 }],
      camera: { position: [2.6, 2.4, 5.0], target: [0, 0.5, 1.2] },
      caption: 'Капот приоткрыт; агрегаты под ним в модели не детализированы',
    },
  },
  {
    id: 'glass', service: 'Стёкла и тонировка', text: 'Замена и ремонт стёкол, тонирование.',
    works: ['Замена стёкол', 'Ремонт стёкол', 'Тонирование'],
    model: {
      highlight: ['BodyWindshield', 'BodyDoorLWindow', 'BodyWindowsRearSides', 'BodyRearwindow'], glow: 0.1,
      actions: [{ kind: 'move', node: 'BodyDoorLWindow', offset: [0, -0.24, 0] }],
      camera: { position: [4.3, 1.7, 1.6], target: [0.5, 0.85, -0.1] },
      caption: 'Стёкла подсвечены, боковое стекло двери опущено',
    },
  },
  {
    id: 'electric', service: 'Автоэлектрика', text: 'Диагностика и ремонт электрооборудования.',
    works: ['Диагностика электрооборудования', 'Ремонт электрооборудования'],
    model: {
      highlight: ['BodyHeadlights', 'BodyTaillights', 'BodyTurnsignalsRear'],
      actions: [],
      camera: { position: [2.0, 1.1, 5.5], target: [0, 0.55, 1.6] },
      caption: 'Фары и фонари — внешнее электрооборудование автомобиля',
    },
  },
  {
    id: 'body', service: 'Кузовные работы', text: 'Ремонт и окраска кузовных элементов.',
    works: ['Ремонт кузовных элементов', 'Окраска'],
    model: {
      highlight: ['BodyDoorLColor1', 'BodyDoorLColor2'], glow: 0.09,
      actions: [{ kind: 'rotate', node: 'BodyDoorLColor1', axis: [0, 1, 0], angle: -0.85 }],
      camera: { position: [4.9, 1.5, 2.2], target: [0.9, 0.6, -0.2] },
      caption: 'Левая дверь открыта: кузовная панель',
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
