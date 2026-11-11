import { useEffect, useRef } from 'react'
import ParkingCar, { useMedia } from './ParkingCar'

/** С этой ширины машина стоит справа от текста; уже — под поиском. */
const DESKTOP = '(min-width: 1200px)'

/**
 * Фон первого экрана главной: тёмная студия (графит под текстом, справа — мягкий верхний свет и пол
 * с перспективной разметкой). На десктопе справа въезжает и паркуется автомобиль (ParkingCar),
 * на телефоне машина стоит под поиском (см. Hero.tsx).
 * Лёгкий параллакс сцены от курсора — только мышь, кадр считается только при движении.
 */
export function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null)
  const desktop = useMedia(DESKTOP)

  useEffect(() => {
    const el = ref.current
    if (!el || !desktop) return
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!fine || reduced) return
    let raf = 0, tx = 0, ty = 0, x = 0, y = 0
    const step = () => {
      x += (tx - x) * 0.08
      y += (ty - y) * 0.08
      el.style.setProperty('--px', x.toFixed(3))
      el.style.setProperty('--py', y.toFixed(3))
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.002 ? requestAnimationFrame(step) : 0
    }
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2
      ty = (e.clientY / window.innerHeight - 0.5) * 2
      if (!raf) raf = requestAnimationFrame(step)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [desktop])

  return (
    <div ref={ref} className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-ink-950" aria-hidden>
      <div className="studio-bg absolute inset-0" />
      <div className="studio-floor" />
      <div className="hero-grid-tech absolute inset-0" />
      {desktop && (
        <div className="hero-car">
          <ParkingCar sizes="62vw" priority />
        </div>
      )}
      <div className="hero-bg-accent absolute inset-x-0 bottom-0 h-px" />
    </div>
  )
}

/** Машина под поиском на телефонах и планшетах. */
export function HeroCarMobile() {
  const desktop = useMedia(DESKTOP)
  if (desktop) return null
  return (
    <div className="relative -mx-6 mt-6 sm:mx-0" aria-hidden>
      <div className="studio-floor-mobile" />
      <ParkingCar sizes="100vw" />
    </div>
  )
}
