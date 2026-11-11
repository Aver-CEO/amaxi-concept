import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/**
 * Фон первого экрана главной: видео, отрендеренное в Blender (tools/blender/render_hero.py):
 * автомобиль выезжает из глубины тёмной студии, уходит в занос и встаёт справа в ракурсе 3/4.
 *
 *  - десктоп (≥ 1200 px): видео 5 с, один раз, без зацикливания; WebM (VP9) с запасным MP4 (H.264);
 *    до старта виден первый кадр (постер), после окончания видео стоит на последнем кадре — без скачка;
 *    загрузка видео начинается после события load и простоя браузера, чтобы не мешать первому экрану и поиску;
 *  - prefers-reduced-motion или отказ автозапуска: статичный последний кадр (машина уже на месте);
 *  - телефоны и планшеты: отдельная статичная композиция под поиском (HeroCarMobile).
 * Модель — «Car Concept» (CC BY 4.0), см. подвал сайта и CINEMATIC_3D_PRODUCTION.md.
 */
const DESKTOP = '(min-width: 1200px)'

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

const img = (name: string, widths: number[], ext: 'avif' | 'webp') => widths.map((w) => `/hero/${name}-${w}.${ext} ${w}w`).join(', ')

function Poster({ name, eager }: { name: 'start' | 'end'; eager?: boolean }) {
  return (
    <picture>
      <source type="image/avif" srcSet={img(`hero-${name}`, [1280, 1920], 'avif')} sizes="100vw" />
      <source type="image/webp" srcSet={img(`hero-${name}`, [1280, 1920], 'webp')} sizes="100vw" />
      <img src={`/hero/hero-${name}-1920.jpg`} alt="" width={1920} height={1080} decoding="async" fetchPriority={eager ? 'high' : undefined}
        className="hero-video absolute inset-0 h-full w-full" />
    </picture>
  )
}

export function HeroVisual() {
  const desktop = useMedia(DESKTOP)
  const reduced = useMedia('(prefers-reduced-motion: reduce)')
  const video = useRef<HTMLVideoElement>(null)
  const [mount, setMount] = useState(false)
  const [fallback, setFallback] = useState(false)

  // видео подключаем после загрузки страницы и в момент простоя — поиск и текст первого экрана важнее
  useEffect(() => {
    if (!desktop || reduced) return
    let idle = 0
    const start = () => {
      const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
      idle = ric ? ric(() => setMount(true), { timeout: 1200 }) : window.setTimeout(() => setMount(true), 200)
    }
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
    return () => {
      window.removeEventListener('load', start)
      const cic = (window as Window & { cancelIdleCallback?: (id: number) => void }).cancelIdleCallback
      if (cic) cic(idle)
      else window.clearTimeout(idle)
    }
  }, [desktop, reduced])

  useEffect(() => {
    const v = video.current
    if (!v) return
    v.play().catch(() => setFallback(true)) // автозапуск запрещён (экономия трафика и т. п.) — показываем финальный кадр
  }, [mount])

  const still = reduced || fallback
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#08090b]" aria-hidden data-testid="hero-visual">
      {desktop && <Poster name={still ? 'end' : 'start'} eager />}
      {desktop && mount && !still && (
        <video ref={video} className="hero-video absolute inset-0 h-full w-full" muted playsInline preload="auto"
          poster="/hero/hero-start-1920.jpg" data-testid="hero-video">
          <source src="/hero/hero-drift.webm" type="video/webm" />
          <source src="/hero/hero-drift.mp4" type="video/mp4" />
        </video>
      )}
      {/* читаемость текста: слева кадр уходит в графит */}
      <div className="hero-video-shade absolute inset-0" />
      <div className="hero-bg-accent absolute inset-x-0 bottom-0 h-px" />
    </div>
  )
}

/** Телефоны и планшеты: статичная композиция (машина по центру) под поиском — без видео. */
export function HeroCarMobile() {
  const desktop = useMedia(DESKTOP)
  if (desktop) return null
  return (
    <div className="relative -mx-6 mt-6 overflow-hidden sm:mx-0 sm:rounded-panel" aria-hidden data-testid="hero-car-mobile">
      <picture>
        <source type="image/avif" srcSet="/hero/hero-mobile-960.avif 960w, /hero/hero-mobile-1280.avif 1280w" sizes="100vw" />
        <source type="image/webp" srcSet="/hero/hero-mobile-960.webp 960w, /hero/hero-mobile-1280.webp 1280w" sizes="100vw" />
        <img src="/hero/hero-mobile-1280.webp" alt="" width={1280} height={800} decoding="async" loading="lazy" className="block aspect-[2/1] h-auto w-full object-cover object-[50%_78%]" />
      </picture>
    </div>
  )
}
