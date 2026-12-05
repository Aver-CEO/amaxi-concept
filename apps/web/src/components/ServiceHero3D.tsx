import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { IconSpinner } from './icons'
import { prefersStatic3D, useNearScreen } from '../lib/useNearScreen'
import { MERCEDES_SOURCE, SERVICE_POSTER, ZONES, detectQuality, hasWebGL, prefersReducedMotion, type ZoneId } from '../service3d/config'

/** React Three Fiber + three.js + модель грузятся только здесь, отдельным чанком. */
const ServiceCar3D = lazy(() => import('./ServiceCar3D'))

class ServiceCanvasBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.onError() }
  render() { return this.state.failed ? null : this.props.children }
}

type Props = {
  selected: ZoneId | null
  onSelect: (id: ZoneId | null) => void
  /** Зона, на которую навели в списке услуг слева. */
  externalZone: ZoneId | null
  /** Подставить услугу в форму записи и прокрутить к ней. */
  onBook: (service: string) => void
  /** Левая колонка первого экрана: заголовок, кнопки, список услуг. */
  children: ReactNode
}

/**
 * Первый экран автосервиса целиком - одна студия: холст 3D занимает всю секцию (зал, потолочный свет, пол
 * с отражением), текст слева лежит на затемнении, машина кадрируется в правую область (stage).
 * Выбор направления: подлёт камеры → подсветка → снятие детали → открытие узла (только реальные детали модели).
 * Без WebGL - статичный рендер той же машины на фоне студии.
 */
export default function ServiceHero3D({ selected, onSelect, externalZone, onBook, children }: Props) {
  // 3D только на широких экранах без уменьшенного движения и только когда блок подходит к экрану
  const [can3d] = useState(() => hasWebGL() && !prefersStatic3D())
  const [quality] = useState(detectQuality)
  const [reduced] = useState(prefersReducedMotion)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [hover3d, setHover3d] = useState<ZoneId | null>(null)
  const hoverAnchor = useRef<{ x: number; y: number } | null>(null)
  const clearCarHover = () => { hoverAnchor.current = null; setHover3d(null) }
  const stageRef = useRef<HTMLDivElement>(null)
  const rootRef = useRef<HTMLElement>(null)
  const shadeRef = useRef<HTMLDivElement>(null)
  const onShade = useCallback((opacity: number) => {
    if (shadeRef.current) shadeRef.current.style.opacity = String(opacity)
  }, [])

  const [hovered, setHovered] = useState<ZoneId | null>(null)
  const [settledZone, setSettledZone] = useState<string | null>(null)
  const suppress = useRef<ZoneId | null>(null)
  const candidate = externalZone ?? hover3d
  const active = selected ?? (hovered === candidate ? hovered : null)
  const zone = ZONES.find(z => z.id === active) ?? null
  const near = useNearScreen(rootRef)
  const show3d = can3d && !failed && near
  const onReady = useCallback(() => setReady(true), [])
  const onError = useCallback(() => setFailed(true), [])
  // после восстановления WebGL-контекста холст создаётся заново: модель уже в кэше браузера
  const [canvasKey, setCanvasKey] = useState(0)
  const onRestore = useCallback(() => { setReady(false); setCanvasKey(k => k + 1) }, [])

  useEffect(() => {
    if (!candidate) { suppress.current = null; return }
    if (selected || suppress.current === candidate) return
    const timer = window.setTimeout(() => setHovered(candidate), 240)
    return () => { window.clearTimeout(timer); setHovered(null) }
  }, [candidate, selected])

  const reset = useCallback(() => {
    suppress.current = candidate
    setHovered(null)
    hoverAnchor.current = null
    setHover3d(null)
    onSelect(null)
  }, [candidate, onSelect])
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') reset() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, reset])

  return (
    <section ref={rootRef} className="svc-hero relative isolate overflow-hidden text-white"
      data-testid="service-hero-3d" data-mode={show3d ? (ready ? '3d' : 'loading') : 'static'}>
      {/* студия до загрузки 3D и без WebGL: тот же зал средствами CSS */}
      <div className="svc-backdrop absolute inset-0 -z-20" aria-hidden />
      {show3d && (
        <div className={`absolute inset-0 -z-10 transition-opacity motion-reduce:transition-none ${ready ? 'opacity-100' : 'opacity-0'}`} data-testid="service-canvas" onPointerLeave={clearCarHover}
          onPointerMove={event => {
            const point = hoverAnchor.current
            if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 70) clearCarHover()
          }}>
          <ServiceCanvasBoundary key={canvasKey} onError={onError}>
          <Suspense fallback={null}>
            <ServiceCar3D active={active} hover={hover3d ?? externalZone} quality={quality} reducedMotion={reduced} stageRef={stageRef}
              onPick={(id) => selected === id ? reset() : onSelect(id)} onHover={(id, point) => {
                if (hoverAnchor.current) return
                hoverAnchor.current = point
                setHover3d(id)
              }}
              onReady={onReady} onShade={onShade} onError={onError} onRestore={onRestore}
              onState={(s, phase) => { if (rootRef.current) { rootRef.current.dataset.scene = s; rootRef.current.dataset.phase = phase } setSettledZone(s.endsWith('|done') ? s.split('|')[0] : null) }} />
          </Suspense>
          </ServiceCanvasBoundary>
          <div ref={shadeRef} data-testid="service-transition" aria-hidden className="pointer-events-none absolute inset-0 bg-[#10151b] opacity-0" />
        </div>
      )}
      {/* затемнение под текстом слева и плавный переход к следующей секции */}
      <div className="svc-shade pointer-events-none absolute inset-0 -z-10" aria-hidden />

      <div className="container-x pointer-events-none grid gap-6 pb-10 pt-10 sm:pt-14 lg:min-h-[640px] lg:grid-cols-[0.82fr_1.18fr] lg:items-center lg:gap-8 lg:pb-14">
        <div className="svc-text pointer-events-auto relative">{children}</div>

        <div className="min-w-0">
          <div ref={stageRef} className="relative aspect-[4/3] sm:aspect-[16/10]"
            role="group" aria-label="Автомобиль: выберите направление сервиса в списке или нажмите на деталь">
            {/* рендер той же машины из Blender: виден сразу, пока грузится 3D, и остаётся без WebGL */}
            {!(show3d && ready) && (
              <img src={SERVICE_POSTER} alt="Mercedes-Benz E-Class W212" width={1440} height={810}
                fetchPriority="high" className="svc-poster absolute inset-0 size-full object-contain" />
            )}
            {show3d && !ready && (
              <p className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-[4px] bg-ink-950/70 px-2.5 py-1.5 text-xs text-ink-400" role="status">
                <IconSpinner size={14} className="motion-safe:animate-spin" /> Загружаем 3D-модель…
              </p>
            )}
          </div>

          {/* панель информации - под машиной, в пределах правой колонки */}
          <div className="pointer-events-auto mt-3 rounded-card border border-white/10 bg-ink-950/95 p-4 text-white" aria-live="polite" data-testid="zone-card">
            {zone ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <p className="text-base font-bold leading-tight">{zone.service}</p>
                  <p className="mt-1 text-sm text-ink-400">{zone.text}</p>
                  {zone.id === 'ac' && show3d && <p className="mt-1 text-xs text-ink-400">Расположение портов и показания давления демонстрационные.</p>}
                  <p className="mt-2 text-xs text-ink-400" data-testid="zone-caption">
                    {zone.model && show3d && ready && settledZone === zone.id ? zone.model.caption : zone.model && show3d ? (zone.id === 'maintenance' ? 'Замена воздушного фильтра и масляного картриджа.' : zone.id === 'locksmith' ? 'Демонстрация обслуживания переднего колеса.' : zone.id === 'electric' ? 'Демонстрация замера постоянного напряжения на разъёме питания.' : 'Демонстрация выбранной операции.') : 'Выберите «Записаться», чтобы передать выбранную услугу.'}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <button type="button" onClick={reset} data-testid="zone-reset"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/10 bg-ink-950/80 px-3 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-900">
                    Собрать автомобиль
                  </button>
                  <button type="button" onClick={() => onBook(zone.service)} className="btn btn-primary h-10 px-4 text-sm" data-testid="zone-book">
                    Записаться
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-sm text-ink-400">
                Выберите направление обслуживания в списке или узел на автомобиле.
              </p>
            )}
          </div>
          <p className="pointer-events-auto mt-2 text-[11px] text-ink-400">
            Mercedes-Benz W212 · <a href={MERCEDES_SOURCE} className="underline">Black Snow</a> ·{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" className="underline">CC BY 4.0</a> · модель адаптирована для AMAXI
          </p>
        </div>
      </div>
    </section>
  )
}
