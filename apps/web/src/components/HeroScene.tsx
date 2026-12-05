import { useSyncExternalStore } from 'react'

/**
 * Фон первого экрана главной: фото гаража с машиной справа (исходник assets-src/hero/garage-car.png.png).
 * Без 3D и видео, только картинка.
 *
 *  - десктоп (от 1200 px): фото на весь первый экран, слева под текстом затемнение;
 *  - телефоны и планшеты: текст и поиск на тёмном фоне, под ними фото блоком 16:10 (HeroCarMobile).
 */
const DESKTOP = '(min-width: 1200px)'
const BASE = import.meta.env.BASE_URL
const GARAGE_SET = `${BASE}hero/garage-1280.webp 1280w, ${BASE}hero/garage-1920.webp 1920w`

function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

function Garage({ className }: { className: string }) {
  return (
    <picture>
      <source type="image/webp" srcSet={GARAGE_SET} sizes="100vw" />
      <img src={`${BASE}hero/garage-1920.webp`} alt="" width={1920} height={1098} decoding="async" fetchPriority="high"
        className={className} />
    </picture>
  )
}

export function HeroVisual() {
  const desktop = useMedia(DESKTOP)
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-[#0d0f12]" aria-hidden data-testid="hero-visual">
      {desktop && <Garage className="hero-photo" />}
      {desktop && <div className="hero-photo-shade absolute inset-0" />}
    </div>
  )
}

/** Телефоны и планшеты: фото блоком 16:10 под поиском, машина целиком. */
export function HeroCarMobile() {
  const desktop = useMedia(DESKTOP)
  if (desktop) return null
  return (
    <div className="relative -mx-4 mt-6 overflow-hidden sm:mx-0 sm:rounded-panel" aria-hidden data-testid="hero-car-mobile">
      <Garage className="block aspect-[16/10] h-auto w-full object-cover object-[60%_55%]" />
    </div>
  )
}
