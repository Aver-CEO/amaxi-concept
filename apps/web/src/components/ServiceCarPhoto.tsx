import { useId } from 'react'
import { PHOTO, ZONES, type PhotoShape, type ZoneId } from '../service3d/config'

/**
 * Реалистичный автомобиль на первом экране автосервиса (фото, пока нет 3D-модели или рендера).
 * Выбранная зона подсвечивается: остальной кадр слегка затемняется, контур детали — жёлтым.
 * Всё в SVG поверх снимка, без canvas и без бесконечной анимации; переходы — только opacity.
 */
function Shape({ s, ...rest }: { s: PhotoShape } & React.SVGProps<SVGElement>) {
  const p = rest as React.SVGProps<SVGCircleElement & SVGEllipseElement & SVGPolygonElement>
  if (s.kind === 'circle') return <circle cx={s.cx} cy={s.cy} r={s.r} {...p} />
  if (s.kind === 'ellipse') return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={s.rotate ? `rotate(${s.rotate} ${s.cx} ${s.cy})` : undefined} {...p} />
  return <polygon points={s.points.map((pt) => pt.join(',')).join(' ')} strokeLinejoin="round" {...p} />
}

const src = (w: number, ext: 'avif' | 'webp') => `${PHOTO.base}-${w}.${ext} ${w}w`
const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`

type Props = {
  current: ZoneId | null
  pinned: ZoneId | null
  onSelect: (id: ZoneId) => void
  onPreview: (id: ZoneId | null) => void
}

export default function ServiceCarPhoto({ current, pinned, onSelect, onPreview }: Props) {
  const uid = useId().replace(/:/g, '')
  const active = ZONES.find((z) => z.id === current) ?? null
  const hover = (id: ZoneId | null) => (e: { pointerType?: string }) => { if (!e.pointerType || e.pointerType === 'mouse') onPreview(id) }

  return (
    <div className="service-car relative" style={{ aspectRatio: `${PHOTO.width} / ${PHOTO.height}` }} data-testid="service-car-photo"
      role="group" aria-label="Автомобиль: выберите зону, чтобы увидеть услугу">
      <picture>
        <source type="image/avif" srcSet={`${src(960, 'avif')}, ${src(1600, 'avif')}`} sizes="(min-width: 1024px) 56vw, 100vw" />
        <source type="image/webp" srcSet={`${src(960, 'webp')}, ${src(1600, 'webp')}`} sizes="(min-width: 1024px) 56vw, 100vw" />
        <img src={`${PHOTO.base}-1600.webp`} alt="" width={1600} height={808} decoding="async" fetchPriority="high" className="service-car-img absolute inset-0 h-full w-full" />
      </picture>

      <svg viewBox={`0 0 ${PHOTO.width} ${PHOTO.height}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <filter id={`soft-${uid}`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16" /></filter>
          <mask id={`spot-${uid}`}>
            <rect width={PHOTO.width} height={PHOTO.height} fill="#fff" />
            {active && <Shape s={active.photo.shape} fill="#000" filter={`url(#soft-${uid})`} />}
          </mask>
        </defs>
        {/* затемнение всего, кроме выбранной зоны */}
        <rect width={PHOTO.width} height={PHOTO.height} fill="rgb(8 9 11 / .55)" mask={`url(#spot-${uid})`}
          className="transition-opacity duration-300" style={{ opacity: active ? 1 : 0 }} />
        {ZONES.map((z) => (
          <g key={z.id} className="transition-opacity duration-300" style={{ opacity: current === z.id ? 1 : 0 }}>
            <Shape s={z.photo.shape} fill="rgb(255 196 0 / .14)" stroke="#ffc400" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          </g>
        ))}
      </svg>

      {ZONES.map((z) => {
        const on = current === z.id
        return (
          <button key={z.id} type="button" data-testid={`zone-${z.id}`} aria-label={z.service} aria-pressed={pinned === z.id}
            onClick={() => onSelect(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)}
            onFocus={() => onPreview(z.id)} onBlur={() => onPreview(null)}
            className="absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full outline-none focus-visible:ring-4 focus-visible:ring-amaxi-400/60 sm:size-9"
            style={{ left: pct(z.photo.spot[0], PHOTO.width), top: pct(z.photo.spot[1], PHOTO.height) }}>
            <span className={`grid size-4 place-items-center rounded-full border-2 shadow-[0_0_0_3px_rgba(255,196,0,0.16)] transition sm:size-5 sm:shadow-[0_0_0_4px_rgba(255,196,0,0.16)] ${on ? 'scale-125 border-ink-950 bg-amaxi-400' : 'border-amaxi-400 bg-ink-950/80'}`} aria-hidden>
              <span className={`size-1.5 rounded-full ${on ? 'bg-ink-950' : 'bg-amaxi-400'}`} />
            </span>
          </button>
        )
      })}
    </div>
  )
}
