import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, CalendarCheck, Loader2, MousePointerClick } from 'lucide-react'
import { ZONES, detectQuality, hasWebGL, prefersReducedMotion, type ZoneId } from '../service3d/config'
import type { ServiceScene } from '../service3d/scene'

type Mode = 'loading' | '3d' | 'fallback'

type Props = {
  /** Подставить услугу в форму записи и прокрутить к ней. */
  onBook: (service: string) => void
  /** Зона, на которую навели в списке услуг рядом (теги в первом экране). */
  externalZone: ZoneId | null
}

/**
 * Первый экран автосервиса: 3D-автомобиль с метками зон услуг.
 * Режимы: 3D (основной) → статичный вариант (нет WebGL, ошибка) → почти без движения (prefers-reduced-motion).
 * three.js загружается отдельным чанком только здесь.
 */
export default function ServiceHero3D({ onBook, externalZone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<ServiceScene | null>(null)
  const hotspots = useRef(new Map<ZoneId, HTMLElement>())
  const [webgl] = useState(hasWebGL)
  const [mode, setMode] = useState<Mode>(webgl ? 'loading' : 'fallback')
  const [kind, setKind] = useState<'model' | 'placeholder' | null>(null)
  const [pinned, setPinned] = useState<ZoneId | null>(null)
  const [preview, setPreview] = useState<ZoneId | null>(null)
  const [reduced] = useState(prefersReducedMotion)

  const current = preview ?? externalZone ?? pinned
  const zone = ZONES.find((z) => z.id === current) ?? null

  useEffect(() => {
    if (!webgl) return // без WebGL сразу статичный вариант, three.js не загружаем
    let cancelled = false
    let scene: ServiceScene | null = null
    import('../service3d/scene')
      .then(({ createServiceScene }) => {
        if (cancelled || !canvasRef.current) return
        scene = createServiceScene(canvasRef.current, {
          quality: detectQuality(),
          reducedMotion: prefersReducedMotion(),
          hotspots: () => hotspots.current,
          onFail: () => { if (!cancelled) setMode('fallback') },
          onReady: (k) => { if (!cancelled) setKind(k) },
        })
        sceneRef.current = scene
        setMode('3d')
      })
      .catch(() => { if (!cancelled) setMode('fallback') })
    return () => { cancelled = true; scene?.dispose(); sceneRef.current = null }
  }, [webgl])

  useEffect(() => { sceneRef.current?.setActive(current) }, [current, mode])

  const hotspotRef = useCallback((id: ZoneId) => (el: HTMLButtonElement | null) => {
    if (el) hotspots.current.set(id, el)
    else hotspots.current.delete(id)
  }, [])

  const select = (id: ZoneId) => setPinned((p) => (p === id ? null : id))
  const hover = (id: ZoneId | null) => (e: { pointerType?: string }) => { if (!e.pointerType || e.pointerType === 'mouse') setPreview(id) }

  return (
    <div className="relative" data-testid="service-hero-3d" data-mode={mode}>
      <div className="relative h-[270px] overflow-hidden rounded-panel border border-ink-800 bg-[radial-gradient(120%_80%_at_60%_30%,#262a31_0%,#15171b_60%)] sm:h-[360px] lg:h-[440px]"
        role="group" aria-label="Схема автомобиля: выберите зону, чтобы увидеть услугу">
        <div className="hero-grid-tech pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <canvas ref={canvasRef} className={`absolute inset-0 block h-full w-full transition-opacity duration-500 ${mode === '3d' ? 'opacity-100' : 'opacity-0'}`} aria-hidden />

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
              {!reduced && !on && <span className="absolute size-5 rounded-full bg-amaxi-400/40 motion-safe:animate-ping" aria-hidden />}
              <span className={`relative grid size-5 place-items-center rounded-full border-2 transition ${on ? 'scale-125 border-ink-950 bg-amaxi-400' : 'border-amaxi-400 bg-ink-950/80'}`} aria-hidden>
                <span className={`size-1.5 rounded-full ${on ? 'bg-ink-950' : 'bg-amaxi-400'}`} />
              </span>
            </button>
          )
        })}

        {mode === 'fallback' && (
          <div className="absolute inset-0 flex flex-col justify-center p-5 sm:p-8" data-testid="service-hero-fallback">
            <p className="text-sm text-ink-400">Выберите направление:</p>
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {ZONES.map((z) => (
                <li key={z.id}>
                  <button type="button" onClick={() => select(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)} aria-pressed={pinned === z.id}
                    className={`h-full w-full rounded-field border px-3 py-2.5 text-left text-sm font-semibold transition ${current === z.id ? 'border-amaxi-400 bg-amaxi-400 text-ink-950' : 'border-ink-800 bg-ink-900/70 text-white hover:border-ink-400'}`}>
                    {z.service}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {mode === '3d' && kind === 'placeholder' && (
          <p className="pointer-events-none absolute right-3 top-3 rounded-md bg-ink-950/70 px-2 py-1 text-[11px] text-ink-400">Схематичная 3D-модель</p>
        )}
      </div>

      {/* Карточка зоны: на десктопе поверх сцены, на телефоне — под ней. */}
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
              <button type="button" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })}
                className="btn btn-ghost-dark h-9 px-3 text-sm"><ArrowDown size={15} /> Все услуги</button>
            </div>
          </>
        ) : (
          <p className="flex items-start gap-2 text-sm text-ink-400">
            <MousePointerClick size={17} className="mt-0.5 shrink-0 text-amaxi-400" />
            {mode === 'fallback' ? 'Выберите направление, чтобы увидеть, чем поможет сервис.' : 'Нажмите на точку на автомобиле, чтобы увидеть услугу и записаться.'}
          </p>
        )}
      </div>
    </div>
  )
}
