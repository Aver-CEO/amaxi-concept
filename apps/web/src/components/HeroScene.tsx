import { useEffect, useRef } from 'react'

/**
 * Визуал первого экрана главной: кинематографичное фото автомобиля справа, слева — графит под текст и поиск.
 *
 * Фото: Unsplash, автор @oneminch — https://unsplash.com/photos/Be9l24zYaa4
 * Лицензия Unsplash License: бесплатное коммерческое использование, атрибуция не обязательна (сведения — docs/ASSETS.md).
 * Файлы public/hero/: hero-car-{960,1600}.{avif,webp}. Атмосферный снимок, а не фото товара AMAXI.
 *
 * Движение (только transform/opacity, без фильтров и видео):
 *  - мягкое «дыхание» свечения фары и медленный проход света по кузову (CSS, раз в несколько секунд);
 *  - лёгкий параллакс фото от курсора (только мышь, кадр считается только при движении мыши);
 *  - при prefers-reduced-motion всё статично.
 * Это главный элемент первого экрана (LCP): без lazy-loading, fetchPriority="high".
 */
const SRC = (w: number, ext: 'avif' | 'webp') => `/hero/hero-car-${w}.${ext} ${w}w`
const SIZES = '(min-width: 1024px) 64vw, 100vw'

export function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const fine = window.matchMedia('(pointer: fine) and (min-width: 1024px)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduced) return
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0
    const step = () => {
      x += (tx - x) * 0.08
      y += (ty - y) * 0.08
      el.style.setProperty('--px', x.toFixed(2))
      el.style.setProperty('--py', y.toFixed(2))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.01 ? requestAnimationFrame(step) : 0
    }
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2
      ty = (e.clientY / window.innerHeight - 0.5) * 2
      if (!raf) raf = requestAnimationFrame(step)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-ink-950" aria-hidden>
      <div ref={ref} className="hero-photo-frame">
        {/* «обложка» с пропорциями снимка: свечение фары стоит в процентах от неё и не съезжает на любых экранах */}
        <div className="hero-photo-box">
          <picture>
            <source type="image/avif" srcSet={`${SRC(960, 'avif')}, ${SRC(1600, 'avif')}`} sizes={SIZES} />
            <source type="image/webp" srcSet={`${SRC(960, 'webp')}, ${SRC(1600, 'webp')}`} sizes={SIZES} />
            <img src="/hero/hero-car-1600.webp" alt="" width={1600} height={1066} decoding="async" fetchPriority="high" className="absolute inset-0 h-full w-full" />
          </picture>
          <span className="hero-headlight" />
          <span className="hero-sweep" />
        </div>
      </div>
      <div className="hero-bg-shade absolute inset-0" />
      <div className="hero-grid-tech absolute inset-0" />
      <div className="hero-bg-accent absolute inset-x-0 bottom-0 h-px" />
    </div>
  )
}
