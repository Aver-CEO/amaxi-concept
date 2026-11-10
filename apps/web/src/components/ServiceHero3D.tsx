import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, CalendarCheck, Gauge, Loader2, MousePointerClick, PanelTop, Snowflake, SprayCan, Wrench, Zap, type LucideIcon } from 'lucide-react'
import { CAR_MODEL_URL, ZONES, detectQuality, hasWebGL, prefersReducedMotion, type ZoneId } from '../service3d/config'
import type { ServiceScene } from '../service3d/scene'

/** static — модели нет (или нет WebGL / ошибка): аккуратный блок направлений без изображения машины. */
type Mode = 'static' | 'loading' | '3d'

type Props = {
  /** Подставить услугу в форму записи и прокрутить к ней. */
  onBook: (service: string) => void
  /** Зона, на которую навели в тегах услуг рядом. */
  externalZone: ZoneId | null
}

const ICONS: Record<ZoneId, LucideIcon> = {
  maintenance: Gauge, locksmith: Wrench, glass: PanelTop, electric: Zap, ac: Snowflake, body: SprayCan,
}

/**
 * Первый экран автосервиса.
 *  - Есть модель (CAR_MODEL_URL) и WebGL: 3D-автомобиль с метками зон (three.js грузится только здесь).
 *  - Модели нет, WebGL нет или ошибка: статичный блок направлений. Нарисованной машины нет намеренно.
 * Выбор зоны и переход к записи работают одинаково в обоих режимах.
 */
export default function ServiceHero3D({ onBook, externalZone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<ServiceScene | null>(null)
  const hotspots = useRef(new Map<ZoneId, HTMLElement>())
  const [can3d] = useState(() => !!CAR_MODEL_URL && hasWebGL())
  const [mode, setMode] = useState<Mode>(can3d ? 'loading' : 'static')
  const [pinned, setPinned] = useState<ZoneId | null>(null)
  const [preview, setPreview] = useState<ZoneId | null>(null)

  const current = preview ?? externalZone ?? pinned
  const zone = ZONES.find((z) => z.id === current) ?? null

  useEffect(() => {
    if (!can3d || !CAR_MODEL_URL) return
    let cancelled = false
    let scene: ServiceScene | null = null
    const modelUrl = CAR_MODEL_URL
    import('../service3d/scene')
      .then(({ createServiceScene }) => {
        if (cancelled || !canvasRef.current) return
        scene = createServiceScene(canvasRef.current, {
          modelUrl,
          quality: detectQuality(),
          reducedMotion: prefersReducedMotion(),
          hotspots: () => hotspots.current,
          onReady: () => { if (!cancelled) setMode('3d') },
          onFail: () => { if (!cancelled) setMode('static') },
        })
        sceneRef.current = scene
      })
      .catch(() => { if (!cancelled) setMode('static') })
    return () => { cancelled = true; scene?.dispose(); sceneRef.current = null }
  }, [can3d])

  useEffect(() => { sceneRef.current?.setActive(current) }, [current, mode])

  const hotspotRef = useCallback((id: ZoneId) => (el: HTMLButtonElement | null) => {
    if (el) hotspots.current.set(id, el)
    else hotspots.current.delete(id)
  }, [])

  const select = (id: ZoneId) => setPinned((p) => (p === id ? null : id))
  const hover = (id: ZoneId | null) => (e: { pointerType?: string }) => { if (!e.pointerType || e.pointerType === 'mouse') setPreview(id) }
  const scrollToServices = () =>
    document.getElementById('services')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })

  const card = (
    <div className={`mt-3 rounded-card border border-ink-800 bg-ink-900/95 p-4 text-white ${mode === '3d' ? 'lg:absolute lg:bottom-4 lg:left-4 lg:mt-0 lg:w-[290px] lg:p-3.5 lg:backdrop-blur' : ''}`}
      aria-live="polite" data-testid="zone-card">
      {zone ? (
        <>
          <p className="text-base font-bold leading-tight">{zone.service}</p>
          <p className="mt-1 text-sm text-ink-400">{zone.text}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => onBook(zone.service)} className="btn btn-primary h-9 px-3 text-sm" data-testid="zone-book">
              <CalendarCheck size={16} /> Записаться
            </button>
            <button type="button" onClick={scrollToServices} className="btn btn-ghost-dark h-9 px-3 text-sm"><ArrowDown size={15} /> Все услуги</button>
          </div>
        </>
      ) : (
        <p className="flex items-start gap-2 text-sm text-ink-400">
          <MousePointerClick size={17} className="mt-0.5 shrink-0 text-amaxi-400" />
          {mode === '3d' ? 'Нажмите на точку на автомобиле, чтобы увидеть услугу и записаться.' : 'Выберите направление, чтобы увидеть, чем поможет сервис, и записаться.'}
        </p>
      )}
    </div>
  )

  if (mode === 'static')
    return (
      <div data-testid="service-hero-3d" data-mode="static">
        <div className="rounded-panel border border-ink-800 bg-[radial-gradient(120%_90%_at_70%_0%,#2a2e35_0%,#17191d_65%)] p-4 sm:p-5" data-testid="service-hero-static">
          <p className="text-sm font-semibold text-ink-400">Направления автосервиса</p>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ZONES.map((z) => {
              const Icon = ICONS[z.id]
              const on = current === z.id
              return (
                <li key={z.id}>
                  <button type="button" onClick={() => select(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)}
                    onFocus={() => setPreview(z.id)} onBlur={() => setPreview(null)} aria-pressed={pinned === z.id} data-testid={`zone-${z.id}`}
                    className={`flex h-full min-h-[84px] w-full flex-col justify-between gap-2 rounded-field border p-3 text-left text-sm font-semibold leading-tight transition ${on ? 'border-amaxi-400 bg-amaxi-400 text-ink-950' : 'border-ink-800 bg-ink-950/50 text-white hover:border-ink-400'}`}>
                    <Icon size={20} className={on ? 'text-ink-950' : 'text-amaxi-400'} aria-hidden />
                    {z.service}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {card}
      </div>
    )

  return (
    <div className="relative" data-testid="service-hero-3d" data-mode={mode}>
      {/* нейтральная студия: мягкий свет сверху, графитовый фон */}
      <div className="relative h-[270px] overflow-hidden rounded-panel border border-ink-800 bg-[radial-gradient(90%_70%_at_55%_18%,#3a3f47_0%,#22252b_45%,#141619_100%)] sm:h-[360px] lg:h-[440px]"
        role="group" aria-label="Автомобиль: выберите зону, чтобы увидеть услугу">
        <canvas ref={canvasRef} className={`pointer-events-none absolute inset-0 block h-full w-full transition-opacity duration-500 ${mode === '3d' ? 'opacity-100' : 'opacity-0'}`} aria-hidden />
        {mode === 'loading' && (
          <div className="absolute inset-0 grid place-items-center text-sm text-ink-400" role="status">
            <span className="inline-flex items-center gap-2"><Loader2 size={16} className="motion-safe:animate-spin" /> Загружаем модель автомобиля…</span>
          </div>
        )}
        {mode === '3d' && ZONES.map((z) => {
          const on = current === z.id
          return (
            <button key={z.id} ref={hotspotRef(z.id)} type="button" data-testid={`zone-${z.id}`}
              onClick={() => select(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)}
              onFocus={() => setPreview(z.id)} onBlur={() => setPreview(null)}
              aria-pressed={pinned === z.id} aria-label={z.service}
              className="absolute left-0 top-0 grid size-9 place-items-center rounded-full outline-none [visibility:hidden] focus-visible:ring-4 focus-visible:ring-amaxi-400/60">
              <span className={`relative grid size-5 place-items-center rounded-full border-2 shadow-[0_0_0_4px_rgba(255,196,0,0.18)] transition ${on ? 'scale-125 border-ink-950 bg-amaxi-400' : 'border-amaxi-400 bg-ink-950/80'}`} aria-hidden>
                <span className={`size-1.5 rounded-full ${on ? 'bg-ink-950' : 'bg-amaxi-400'}`} />
              </span>
            </button>
          )
        })}
      </div>
      {card}
    </div>
  )
}
