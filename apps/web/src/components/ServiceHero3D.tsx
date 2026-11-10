import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowDown, CalendarCheck, MousePointerClick } from 'lucide-react'
import { CAR_MODEL_URL, ZONES, detectQuality, hasWebGL, prefersReducedMotion, type ZoneId } from '../service3d/config'
import type { ServiceScene } from '../service3d/scene'
import ServiceCarPhoto from './ServiceCarPhoto'

/**
 * Визуал первого экрана автосервиса: автомобиль с зонами услуг.
 *  - Сейчас: реалистичное фото (ServiceCarPhoto) с подсветкой зон.
 *  - Когда появится GLB (CAR_MODEL_URL): та же логика зон в 3D-сцене (scene.ts, three.js грузится только тогда).
 *    Пока модель грузится или если она не загрузилась — остаётся фото.
 * Выбор зоны хранится на странице (теги услуг слева и метки на машине синхронизированы).
 */
type Props = {
  selected: ZoneId | null
  onSelect: (id: ZoneId | null) => void
  /** Зона, на которую навели в тегах услуг. */
  externalZone: ZoneId | null
  /** Подставить услугу в форму записи и прокрутить к ней. */
  onBook: (service: string) => void
}

export default function ServiceHero3D({ selected, onSelect, externalZone, onBook }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sceneRef = useRef<ServiceScene | null>(null)
  const hotspots = useRef(new Map<ZoneId, HTMLElement>())
  const [can3d] = useState(() => !!CAR_MODEL_URL && hasWebGL())
  const [ready3d, setReady3d] = useState(false)
  const [preview, setPreview] = useState<ZoneId | null>(null)

  const current = preview ?? externalZone ?? selected
  const zone = ZONES.find((z) => z.id === current) ?? null
  const select = (id: ZoneId) => onSelect(selected === id ? null : id)

  useEffect(() => {
    if (!can3d || !CAR_MODEL_URL) return
    let cancelled = false
    let scene: ServiceScene | null = null
    const modelUrl = CAR_MODEL_URL
    import('../service3d/scene')
      .then(({ createServiceScene }) => {
        if (cancelled || !canvasRef.current) return
        scene = createServiceScene(canvasRef.current, {
          modelUrl, quality: detectQuality(), reducedMotion: prefersReducedMotion(),
          hotspots: () => hotspots.current,
          onReady: () => { if (!cancelled) setReady3d(true) },
          onFail: () => { if (!cancelled) setReady3d(false) },
        })
        sceneRef.current = scene
      })
      .catch(() => { /* остаётся фото */ })
    return () => { cancelled = true; scene?.dispose(); sceneRef.current = null }
  }, [can3d])

  useEffect(() => { sceneRef.current?.setActive(current) }, [current, ready3d])

  const hotspotRef = useCallback((id: ZoneId) => (el: HTMLButtonElement | null) => {
    if (el) hotspots.current.set(id, el)
    else hotspots.current.delete(id)
  }, [])
  const hover = (id: ZoneId | null) => (e: { pointerType?: string }) => { if (!e.pointerType || e.pointerType === 'mouse') setPreview(id) }

  return (
    <div data-testid="service-hero-3d" data-mode={ready3d ? '3d' : 'photo'}>
      {!ready3d && <ServiceCarPhoto current={current} pinned={selected} onSelect={select} onPreview={setPreview} />}

      {can3d && (
        <div className={ready3d ? 'relative h-[270px] overflow-hidden rounded-panel bg-[radial-gradient(90%_70%_at_55%_18%,#3a3f47_0%,#22252b_45%,#141619_100%)] sm:h-[360px] lg:h-[420px]' : 'sr-only'}
          role="group" aria-label="Автомобиль: выберите зону, чтобы увидеть услугу">
          <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block h-full w-full" aria-hidden />
          {ready3d && ZONES.map((z) => {
            const on = current === z.id
            return (
              <button key={z.id} ref={hotspotRef(z.id)} type="button" data-testid={`zone-${z.id}`}
                onClick={() => select(z.id)} onPointerEnter={hover(z.id)} onPointerLeave={hover(null)}
                onFocus={() => setPreview(z.id)} onBlur={() => setPreview(null)}
                aria-pressed={selected === z.id} aria-label={z.service}
                className="absolute left-0 top-0 grid size-9 place-items-center rounded-full outline-none [visibility:hidden] focus-visible:ring-4 focus-visible:ring-amaxi-400/60">
                <span className={`grid size-5 place-items-center rounded-full border-2 shadow-[0_0_0_4px_rgba(255,196,0,0.16)] transition ${on ? 'scale-125 border-ink-950 bg-amaxi-400' : 'border-amaxi-400 bg-ink-950/80'}`} aria-hidden>
                  <span className={`size-1.5 rounded-full ${on ? 'bg-ink-950' : 'bg-amaxi-400'}`} />
                </span>
              </button>
            )
          })}
        </div>
      )}

      <div className="relative z-10 -mt-2 rounded-card border border-ink-800 bg-ink-900/95 p-4 text-white sm:mx-6 sm:-mt-6 sm:backdrop-blur" aria-live="polite" data-testid="zone-card">
        {zone ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight">{zone.service}</p>
              <p className="mt-1 text-sm text-ink-400">{zone.text}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => onBook(zone.service)} className="btn btn-primary h-10 px-4 text-sm" data-testid="zone-book">
                <CalendarCheck size={16} /> Записаться
              </button>
              <button type="button" onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })}
                className="btn btn-ghost-dark h-10 px-3 text-sm" aria-label="Все направления"><ArrowDown size={16} /></button>
            </div>
          </div>
        ) : (
          <p className="flex items-start gap-2 text-sm text-ink-400">
            <MousePointerClick size={17} className="mt-0.5 shrink-0 text-amaxi-400" />
            Выберите точку на автомобиле или услугу в списке — покажем, чем поможет сервис.
          </p>
        )}
      </div>
    </div>
  )
}
