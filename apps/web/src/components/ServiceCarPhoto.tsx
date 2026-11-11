import { useMemo, type CSSProperties } from 'react'
import { PHOTO, ZONES, type PhotoShape, type Zone, type ZoneId } from '../service3d/config'

/**
 * Интерактивный автомобиль первого экрана автосервиса («разборка» по зонам) из слоёв реального фото.
 * Каждая зона — вырезка того же снимка по контуру детали (clip-path). При наведении или выборе деталь
 * подсвечивается и выдвигается из кузова (капот приподнимается, стёкла поднимаются, колесо выезжает и
 * проворачивается, фара и решётка выходят вперёд), остальная машина притеняется, рядом — подпись.
 * На месте вынутой детали остаётся её притенённый «след» на кузове — как на сервисной схеме.
 * Только transform/opacity/filter на одной активной детали; без canvas и бесконечной анимации.
 */
const src = (w: number, ext: 'avif' | 'webp') => `${PHOTO.base}-${w}.${ext} ${w}w`
const SIZES = '(min-width: 1200px) 58vw, 100vw'

type Box = { x: number; y: number; w: number; h: number }

function bbox(s: PhotoShape): Box {
  if (s.kind === 'circle') return { x: s.cx - s.r, y: s.cy - s.r, w: 2 * s.r, h: 2 * s.r }
  if (s.kind === 'ellipse') return { x: s.cx - s.rx, y: s.cy - s.ry, w: 2 * s.rx, h: 2 * s.ry }
  const xs = s.points.map((p) => p[0]), ys = s.points.map((p) => p[1])
  const x = Math.min(...xs), y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

/** clip-path в процентах от рамки детали. */
function clip(s: PhotoShape, b: Box): string {
  const px = (v: number) => `${(((v - b.x) / b.w) * 100).toFixed(2)}%`
  const py = (v: number) => `${(((v - b.y) / b.h) * 100).toFixed(2)}%`
  if (s.kind === 'circle' || s.kind === 'ellipse') return 'ellipse(50% 50% at 50% 50%)'
  return `polygon(${s.points.map(([x, y]) => `${px(x)} ${py(y)}`).join(', ')})`
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`

function Picture({ className, priority }: { className: string; priority?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={`${src(960, 'avif')}, ${src(1600, 'avif')}`} sizes={SIZES} />
      <source type="image/webp" srcSet={`${src(960, 'webp')}, ${src(1600, 'webp')}`} sizes={SIZES} />
      <img src={`${PHOTO.base}-1600.webp`} alt="" width={1600} height={808} decoding="async" fetchPriority={priority ? 'high' : undefined} className={className} draggable={false} />
    </picture>
  )
}

type Props = {
  current: ZoneId | null
  pinned: ZoneId | null
  onSelect: (id: ZoneId) => void
  onPreview: (id: ZoneId | null) => void
}

function Callout({ z }: { z: Zone }) {
  const [x, y] = z.photo.spot
  const side = z.photo.label
  return (
    <div className={`xc-callout xc-callout-${side} xc-align-${x > PHOTO.width * 0.7 ? 'end' : x < PHOTO.width * 0.3 ? 'start' : 'center'}`} style={{ left: pct(x, PHOTO.width), top: pct(y, PHOTO.height) }} aria-hidden>
      <span className="xc-callout-line" />
      <span className="xc-callout-box">
        <b>{z.service}</b>
        <span>{z.works.join(' · ')}</span>
      </span>
    </div>
  )
}

export default function ServiceCarPhoto({ current, pinned, onSelect, onPreview }: Props) {
  const { width: W, height: H } = PHOTO
  const parts = useMemo(() => ZONES.map((z) => {
    const b = bbox(z.photo.shape)
    const o = z.photo.origin
    const style = {
      left: pct(b.x, W), top: pct(b.y, H), width: pct(b.w, W), height: pct(b.h, H),
      transformOrigin: o ? `${((o[0] - b.x) / b.w) * 100}% ${((o[1] - b.y) / b.h) * 100}%` : '50% 50%',
      ['--move' as string]: z.photo.move,
      ['--iw' as string]: `${(W / b.w) * 100}%`,
      ['--il' as string]: `${(-b.x / b.w) * 100}%`,
      ['--it' as string]: `${(-b.y / b.h) * 100}%`,
    } as CSSProperties
    return { z, style, clipPath: clip(z.photo.shape, b) }
  }), [W, H])
  const active = ZONES.find((z) => z.id === current) ?? null
  const hover = (id: ZoneId | null) => (e: { pointerType?: string }) => { if (!e.pointerType || e.pointerType === 'mouse') onPreview(id) }

  return (
    <div className={`xc ${active ? 'xc-active' : ''}`} data-testid="service-car-photo" role="group" aria-label="Автомобиль: выберите зону, чтобы увидеть услугу">
      <div className="xc-floor" aria-hidden />
      <div className="xc-car" style={{ aspectRatio: `${W} / ${H}` }}>
        <div className="xc-shadow" aria-hidden />
        <Picture className="xc-base car-mask" priority />

        {parts.map(({ z, style, clipPath }) => (
          <div key={z.id} className="xc-part" data-on={current === z.id || undefined} style={style}>
            {/* клип — на внутреннем слое (по нему же работает наведение), свечение — на внешнем */}
            <div className="xc-part-clip" style={{ clipPath }} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)} onClick={() => onSelect(z.id)} aria-hidden>
              <Picture className="xc-part-img" />
              <span className="xc-part-tint" />
            </div>
          </div>
        ))}

        {active && <Callout key={active.id} z={active} />}

        {ZONES.map((z) => (
          <button key={z.id} type="button" data-testid={`zone-${z.id}`} aria-label={z.service} aria-pressed={pinned === z.id}
            onClick={() => onSelect(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)}
            onFocus={() => onPreview(z.id)} onBlur={() => onPreview(null)}
            className={`xc-dot ${current === z.id ? 'xc-dot-on' : ''}`}
            style={{ left: pct(z.photo.spot[0], W), top: pct(z.photo.spot[1], H) }}>
            <span aria-hidden />
          </button>
        ))}
      </div>
    </div>
  )
}
