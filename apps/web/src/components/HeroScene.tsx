/**
 * Сцена первого экрана: ночная мастерская и тормозной узел.
 * Всё нарисовано средствами CSS/SVG специально для проекта — фотографий, моделей и чужих изображений нет.
 *
 * Слои фона и деталь получают нормализованное положение курсора (mx, my ∈ [-1; 1])
 * и смещаются с разной глубиной — лёгкий параллакс. При уменьшенном движении значения остаются нулями.
 */
import { motion, useTransform, type MotionValue } from 'motion/react'

type Pointer = { mx: MotionValue<number>; my: MotionValue<number> }

const useDepth = (v: MotionValue<number>, depth: number) => useTransform(v, (n) => n * depth)

/* ---------------------------------------------------------------- фон ---- */

const LAMPS = [
  { left: '40%', width: '18%', delay: 0.15 },
  { left: '62%', width: '18%', delay: 0.32 },
  { left: '84%', width: '14%', delay: 0.49 },
]

/** Лампа включается с коротким «прогревом», как светодиодная панель, а не мигает гирляндой. */
const lampOn = (delay: number) => ({
  initial: { opacity: 0 },
  animate: { opacity: [0, 0.75, 0.45, 1] },
  transition: { duration: 0.7, delay, times: [0, 0.35, 0.55, 1], ease: 'easeOut' as const },
})

export function HeroBackdrop({ mx, my }: Pointer) {
  const wallX = useDepth(mx, -6), wallY = useDepth(my, -4)
  const lampX = useDepth(mx, -12)
  const floorX = useDepth(mx, -20)

  return (
    <div className="hero-scene pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      {/* стена: панели и тёплое пятно света за деталью */}
      <motion.div className="absolute -inset-8" style={{ x: wallX, y: wallY }}>
        <div className="hero-wall absolute inset-0" />
        <motion.div className="hero-spot absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1.4, delay: 0.5 }} />
      </motion.div>

      {/* потолочные светильники и конусы света */}
      <motion.div className="absolute inset-x-0 top-0 h-[78%]" style={{ x: lampX }}>
        {LAMPS.map((l) => (
          <motion.div key={l.left} className="absolute top-[7%]" style={{ left: l.left, width: l.width }} {...lampOn(l.delay)}>
            <div className="hero-lamp h-[3px] w-full rounded-full" />
            <div className="hero-cone absolute left-1/2 top-[3px] h-[56vh] w-[230%] -translate-x-1/2" />
          </motion.div>
        ))}
      </motion.div>

      {/* пол мастерской: швы плитки и разметка подъёмника */}
      <motion.div className="absolute inset-x-0 bottom-0 h-[52%]" style={{ x: floorX }}>
        <div className="hero-floor absolute -inset-x-1/2 bottom-0 top-0">
          <div className="hero-stripe absolute inset-x-0 top-[44%] h-[30px]" />
        </div>
        <div className="hero-floor-fade absolute inset-0" />
      </motion.div>

      {/* затемнение слева — текст и поиск читаются на любом фоне */}
      <div className="hero-vignette absolute inset-0" />
      <div className="hero-grain absolute inset-0" />
    </div>
  )
}

/* ---------------------------------------------------- тормозной узел ---- */

const C = 260 // центр сцены 520×520
const pt = (r: number, deg: number) => {
  const a = (deg * Math.PI) / 180
  return `${(C + r * Math.cos(a)).toFixed(1)} ${(C + r * Math.sin(a)).toFixed(1)}`
}
/** Дуговой сегмент со скруглёнными торцами (корпус суппорта, мостик). */
function band(ro: number, ri: number, a1: number, a2: number) {
  const cap = (ro - ri) / 2
  return `M${pt(ro, a1)} A${ro} ${ro} 0 0 1 ${pt(ro, a2)} A${cap} ${cap} 0 0 1 ${pt(ri, a2)} A${ri} ${ri} 0 0 0 ${pt(ri, a1)} A${cap} ${cap} 0 0 1 ${pt(ro, a1)}Z`
}
const hex = (cx: number, cy: number, r: number) =>
  Array.from({ length: 6 }, (_, i) => { const a = (Math.PI / 3) * i + Math.PI / 6; return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}` }).join(' ')

const P = (r: number, deg: number) => { const a = (deg * Math.PI) / 180; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)] as const }

/** Крепёж ступицы — отдельный вращающийся слой поверх «шляпки» диска. */
function HubDetails() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full">
      {[0, 72, 144, 216, 288].map((a) => {
        const [x, y] = P(60, a - 90)
        return (
          <g key={`b${a}`}>
            <circle cx={x} cy={y} r="11" fill="#2a2e34" />
            <polygon points={hex(x, y, 8)} fill="#9aa1a9" stroke="#3d424a" strokeWidth="1" />
            <circle cx={x - 2} cy={y - 2} r="2.4" fill="#fff" opacity=".35" />
          </g>
        )
      })}
      <circle cx="200" cy="200" r="31" fill="url(#hs-bore)" />
      <circle cx="200" cy="200" r="42" fill="none" stroke="#000" strokeOpacity=".28" strokeWidth="2" />
    </svg>
  )
}

/** Вращающаяся рабочая поверхность ротора (400×400, центр 200): сверловка и прорези. */
function RotorDetails() {
  const groups = Array.from({ length: 12 }, (_, g) => g * 30)
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full">
      <defs>
        <radialGradient id="hs-hole" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#050607" /><stop offset=".72" stopColor="#15181c" /><stop offset="1" stopColor="#3a3f46" />
        </radialGradient>
        <radialGradient id="hs-bore" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#060708" /><stop offset=".8" stopColor="#1b1e22" /><stop offset="1" stopColor="#555b63" />
        </radialGradient>
      </defs>
      {/* прорези-канавки по спирали */}
      {groups.map((g) => {
        const a = P(110, g + 18), b = P(152, g + 27), c = P(190, g + 33)
        return (
          <g key={`s${g}`}>
            <path d={`M${a[0]} ${a[1]} Q${b[0]} ${b[1]} ${c[0]} ${c[1]}`} fill="none" stroke="#121417" strokeWidth="3.4" strokeLinecap="round" opacity=".7" />
            <path d={`M${a[0] + 1} ${a[1] - 1} Q${b[0] + 1} ${b[1] - 1} ${c[0] + 1} ${c[1] - 1}`} fill="none" stroke="#fff" strokeWidth=".8" strokeLinecap="round" opacity=".12" />
          </g>
        )
      })}
      {/* сверловка: три ряда со смещением */}
      {groups.flatMap((g) => [[126, 0], [148, 5], [170, 10]].map(([r, d]) => {
        const [x, y] = P(r, g + d)
        return (
          <g key={`h${g}-${r}`}>
            <circle cx={x} cy={y} r="5.6" fill="url(#hs-hole)" />
            <circle cx={x} cy={y} r="6.4" fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth=".9" />
          </g>
        )
      }))}
    </svg>
  )
}

/** Суппорт неподвижен: блики и тени на нём «привязаны» к свету сцены. */
function Caliper() {
  const body = band(246, 176, -36, 36)
  return (
    <svg viewBox="0 0 520 520" className="absolute inset-0 h-full w-full overflow-visible">
      <defs>
        <linearGradient id="hs-cal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffe07a" /><stop offset=".35" stopColor="#ffc400" /><stop offset=".75" stopColor="#d99f00" /><stop offset="1" stopColor="#8f6600" />
        </linearGradient>
        <linearGradient id="hs-bridge" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b98800" /><stop offset="1" stopColor="#6e4f00" />
        </linearGradient>
        <linearGradient id="hs-bolt" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e9ecef" /><stop offset=".5" stopColor="#8d949c" /><stop offset="1" stopColor="#3b4047" />
        </linearGradient>
        <filter id="hs-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9" /></filter>
      </defs>
      {/* тень суппорта на диске */}
      <path d={body} fill="#000" opacity=".55" filter="url(#hs-blur)" transform="translate(-10 12)" />
      {/* мостик над кромкой диска */}
      <path d={band(256, 226, -24, 24)} fill="url(#hs-bridge)" />
      {/* корпус */}
      <path d={body} fill="url(#hs-cal)" />
      <path d={band(246, 176, -36, 36)} fill="none" stroke="#6e4f00" strokeOpacity=".55" strokeWidth="1.5" />
      {/* блик по верхней кромке и затенение нижней */}
      <path d={`M${pt(238, -30)} A238 238 0 0 1 ${pt(238, 22)}`} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      <path d={`M${pt(186, -26)} A186 186 0 0 1 ${pt(186, 30)}`} fill="none" stroke="#5a4000" strokeOpacity=".35" strokeWidth="7" strokeLinecap="round" />
      {/* окно колодки */}
      <path d={band(226, 196, -14, 14)} fill="#2b2f35" />
      <path d={band(222, 200, -11, 11)} fill="#4a5058" />
      {/* крепёжные болты и штуцер прокачки */}
      {[-27, 27].map((a) => {
        const [x, y] = pt(211, a).split(' ').map(Number)
        return (
          <g key={a}>
            <circle cx={x} cy={y} r="13" fill="#6e4f00" opacity=".45" />
            <polygon points={hex(x, y, 10)} fill="url(#hs-bolt)" stroke="#2b2f35" strokeWidth="1" />
            <circle cx={x} cy={y} r="3.5" fill="#2b2f35" />
          </g>
        )
      })}
      {(() => { const [x, y] = pt(250, -8).split(' ').map(Number); return <g><rect x={x - 3} y={y - 10} width="12" height="12" rx="2" fill="url(#hs-bolt)" /><rect x={x} y={y - 18} width="6" height="9" rx="1.5" fill="#c9ced4" /></g> })()}
    </svg>
  )
}

/**
 * Тормозной узел: неподвижный «металл» с бликами (свет сцены не вращается) +
 * вращающийся слой с отверстиями и крепежом + неподвижный суппорт.
 */
export function BrakeAssembly({ mx, my }: Pointer) {
  const tiltX = useTransform(my, (n) => n * -7)
  const tiltY = useTransform(mx, (n) => n * 9)
  const shiftX = useDepth(mx, 16), shiftY = useDepth(my, 10)

  return (
    <motion.div className="relative aspect-square w-full [perspective:1400px]" style={{ x: shiftX, y: shiftY }}>
      {/* световое пятно и тень на полу */}
      <div className="hero-floor-glow absolute -bottom-[10%] left-[8%] right-[8%] h-[22%]" />

      <motion.div className="hero-float absolute inset-0 [transform-style:preserve-3d]" style={{ rotateX: tiltX, rotateY: tiltY }}>
        {/* въезд при загрузке: справа, с докручиванием */}
        <motion.div className="absolute inset-0" initial={{ opacity: 0, x: 140 }} animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 1.25, ease: [0.16, 0.84, 0.3, 1], delay: 0.35 }}>
          {/* толщина диска — смещённая тёмная подложка */}
          <div className="absolute inset-[6%] translate-x-[1.2%] translate-y-[2.2%] rounded-full bg-[#121417]" />
          <div className="hero-rotor absolute inset-[6%] rounded-full" />
          <motion.div className="absolute inset-[6%]" initial={{ rotate: -160 }} animate={{ rotate: 0 }}
            transition={{ duration: 1.5, ease: [0.16, 0.84, 0.3, 1], delay: 0.35 }}>
            <div className="hero-rotor-spin h-full w-full"><RotorDetails /></div>
          </motion.div>
          <div className="hero-hat absolute inset-[29%] rounded-full" />
          <motion.div className="absolute inset-[6%]" initial={{ rotate: -160 }} animate={{ rotate: 0 }}
            transition={{ duration: 1.5, ease: [0.16, 0.84, 0.3, 1], delay: 0.35 }}>
            <div className="hero-rotor-spin h-full w-full"><HubDetails /></div>
          </motion.div>
          <div className="hero-sheen absolute inset-[6%] rounded-full" />
          <Caliper />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
