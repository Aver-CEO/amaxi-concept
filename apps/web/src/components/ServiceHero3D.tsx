import { Suspense, lazy, useEffect, useState } from 'react'
import { CalendarCheck, Loader2, MousePointerClick, RotateCcw } from 'lucide-react'
import { SERVICE_POSTER, ZONES, detectQuality, hasWebGL, prefersReducedMotion, type ZoneId } from '../service3d/config'

/** React Three Fiber + three.js + модель грузятся только здесь, отдельным чанком. */
const ServiceCar3D = lazy(() => import('./ServiceCar3D'))

type Props = {
  selected: ZoneId | null
  onSelect: (id: ZoneId | null) => void
  /** Зона, на которую навели в списке услуг слева. */
  externalZone: ZoneId | null
  /** Подставить услугу в форму записи и прокрутить к ней. */
  onBook: (service: string) => void
}

/**
 * Первый экран автосервиса: машина в тёмной студии; выбор направления приближает камеру к узлу,
 * подсвечивает деталь и отделяет её (только реальные детали модели). Информация — в фиксированной
 * панели под сценой, чтобы не перекрывать машину. Без WebGL — статичный рендер той же машины.
 */
export default function ServiceHero3D({ selected, onSelect, externalZone, onBook }: Props) {
  const [can3d] = useState(hasWebGL)
  const [quality] = useState(detectQuality)
  const [reduced] = useState(prefersReducedMotion)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hover3d, setHover3d] = useState<ZoneId | null>(null)

  const zone = ZONES.find((z) => z.id === selected) ?? null
  const show3d = can3d && !failed

  // Esc — сбросить выбранный узел
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onSelect(null) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, onSelect])

  return (
    <div data-testid="service-hero-3d" data-mode={show3d ? (ready ? '3d' : 'loading') : 'static'}>
      <div className="svc-stage relative aspect-[4/3] overflow-hidden rounded-panel border border-ink-800 sm:aspect-[16/10]"
        role="group" aria-label="Автомобиль: выберите направление сервиса в списке или нажмите на деталь">
        {/* рендер той же машины из Blender: видно сразу, пока грузится 3D, и остаётся без WebGL */}
        <picture className={`absolute inset-0 transition-opacity duration-700 ${show3d && ready ? 'opacity-0' : 'opacity-100'}`}>
          <source type="image/avif" srcSet={`${SERVICE_POSTER}-960.avif 960w, ${SERVICE_POSTER}-1600.avif 1600w`} sizes="(min-width: 1024px) 56vw, 100vw" />
          <source type="image/webp" srcSet={`${SERVICE_POSTER}-960.webp 960w, ${SERVICE_POSTER}-1600.webp 1600w`} sizes="(min-width: 1024px) 56vw, 100vw" />
          <img src={`${SERVICE_POSTER}-1600.webp`} alt="" width={1600} height={1000} decoding="async" fetchPriority="high" className="h-full w-full object-cover" />
        </picture>

        {show3d && (
          <div className={`absolute inset-0 transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`} data-testid="service-canvas">
            <Suspense fallback={null}>
              <ServiceCar3D active={selected} hover={hover3d ?? externalZone} quality={quality} reducedMotion={reduced}
                onPick={(id) => onSelect(selected === id ? null : id)} onHover={setHover3d}
                onReady={() => setReady(true)} onError={() => setFailed(true)} />
            </Suspense>
          </div>
        )}

        {show3d && !ready && (
          <p className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-md bg-ink-950/70 px-2.5 py-1.5 text-xs text-ink-400" role="status">
            <Loader2 size={14} className="motion-safe:animate-spin" /> Загружаем 3D-модель…
          </p>
        )}
        {selected && (
          <button type="button" onClick={() => onSelect(null)} data-testid="zone-reset"
            className="absolute right-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink-950/75 px-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-ink-900">
            <RotateCcw size={15} /> Общий вид
          </button>
        )}
      </div>

      {/* фиксированная панель информации — под сценой, машину не перекрывает */}
      <div className="mt-3 rounded-card border border-ink-800 bg-ink-900/95 p-4 text-white" aria-live="polite" data-testid="zone-card">
        {zone ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="text-base font-bold leading-tight">{zone.service}</p>
              <p className="mt-1 text-sm text-ink-400">{zone.text}</p>
              <p className="mt-2 text-xs text-ink-400" data-testid="zone-caption">
                {zone.model ? (show3d ? zone.model.caption : 'Интерактивная модель недоступна в этом браузере.') : 'Отдельного узла в модели нет — направление без показа на машине.'}
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button type="button" onClick={() => onBook(zone.service)} className="btn btn-primary h-10 px-4 text-sm" data-testid="zone-book">
                <CalendarCheck size={16} /> Записаться
              </button>
            </div>
          </div>
        ) : (
          <p className="flex items-start gap-2 text-sm text-ink-400">
            <MousePointerClick size={17} className="mt-0.5 shrink-0 text-amaxi-400" />
            Выберите направление в списке или нажмите на деталь машины — покажем узел и что входит в работы.
          </p>
        )}
      </div>
    </div>
  )
}
