import { useSyncExternalStore } from 'react'
import { asset } from '../lib/route'

/**
 * Фон первого экрана главной: кадр, отрендеренный в Blender (tools/blender/render_hero.py):
 * автомобиль стоит справа в тёмной студии в ракурсе 3/4. Без видео и 3D, только фото.
 *
 *  - десктоп (от 1200 px): фото на весь первый экран, слева кадр уходит в графит под текст и поиск;
 *  - телефоны и планшеты: отдельная композиция под поиском (HeroCarMobile).
 * Модель «Car Concept» (CC BY 4.0), см. подвал сайта.
 */
const DESKTOP = '(min-width: 1200px)'

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

const srcSet = (name: string, widths: number[], ext: 'avif' | 'webp') =>
  widths.map((w) => `${asset(`hero/${name}-${w}.${ext}`)} ${w}w`).join(', ')

export function HeroVisual() {
  const desktop = useMedia(DESKTOP)
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#08090b]" aria-hidden data-testid="hero-visual">
      {desktop && (
        <picture>
          <source type="image/avif" srcSet={srcSet('hero-end', [1280, 1920], 'avif')} sizes="100vw" />
          <source type="image/webp" srcSet={srcSet('hero-end', [1280, 1920], 'webp')} sizes="100vw" />
          <img src={asset('hero/hero-end-1920.jpg')} alt="" width={1920} height={1080} decoding="async" fetchPriority="high"
            className="hero-photo absolute inset-0 h-full w-full" />
        </picture>
      )}
      <div className="hero-photo-shade absolute inset-0" />
    </div>
  )
}

/** Телефоны и планшеты: статичная композиция (машина по центру) под поиском. */
export function HeroCarMobile() {
  const desktop = useMedia(DESKTOP)
  if (desktop) return null
  return (
    <div className="relative -mx-4 mt-6 overflow-hidden sm:mx-0 sm:rounded-panel" aria-hidden data-testid="hero-car-mobile">
      <picture>
        <source type="image/avif" srcSet={srcSet('hero-mobile', [960, 1280], 'avif')} sizes="100vw" />
        <source type="image/webp" srcSet={srcSet('hero-mobile', [960, 1280], 'webp')} sizes="100vw" />
        <img src={asset('hero/hero-mobile-1280.webp')} alt="" width={1280} height={800} decoding="async" loading="lazy"
          className="block aspect-[2/1] h-auto w-full object-cover object-[50%_78%]" />
      </picture>
    </div>
  )
}
