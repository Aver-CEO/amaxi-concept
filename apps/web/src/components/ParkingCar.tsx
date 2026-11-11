import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PHOTO, PHOTO_CAR } from '../service3d/config'

/**
 * Сцена «автомобиль въезжает и паркуется» из слоёв реального фото (без видео и WebGL).
 *  - кузов — фото с мягкой маской (фон снимка чёрный и растворяется в тёмной студии);
 *  - колёса — отдельные круглые вырезки того же снимка, крутятся при движении и встают ровно на место
 *    (полное число оборотов), поэтому в покое совпадают с фото пиксель в пиксель;
 *  - при торможении — лёгкий «клевок» носом, затем включается свет на полу, по кузову изредка проходит блик.
 * Всё на CSS-анимациях transform/opacity; при prefers-reduced-motion машина сразу стоит на месте.
 * Фото отражено по горизонтали: машина едет справа налево, к тексту.
 */
const src = (w: number, ext: 'avif' | 'webp') => `${PHOTO.base}-${w}.${ext} ${w}w`
const pct = (v: number, of: number) => `${(v / of) * 100}%`

export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => { const m = window.matchMedia(query); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb) },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export default function ParkingCar({ sizes = '100vw', priority = false }: { sizes?: string; priority?: boolean }) {
  const img = useRef<HTMLImageElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => { if (img.current?.complete) setReady(true) }, [])
  const { width: W, height: H } = PHOTO
  const [hx, hy] = PHOTO_CAR.headlight

  const picture = (cls: string, ref?: React.Ref<HTMLImageElement>) => (
    <picture>
      <source type="image/avif" srcSet={`${src(960, 'avif')}, ${src(1600, 'avif')}`} sizes={sizes} />
      <source type="image/webp" srcSet={`${src(960, 'webp')}, ${src(1600, 'webp')}`} sizes={sizes} />
      <img ref={ref} src={`${PHOTO.base}-1600.webp`} alt="" width={1600} height={808} decoding="async"
        fetchPriority={priority ? 'high' : undefined} onLoad={ref ? () => setReady(true) : undefined} className={cls} />
    </picture>
  )

  return (
    <div className={`pc ${ready ? 'pc-go' : ''}`} style={{ aspectRatio: `${W} / ${H}`, ['--ground' as string]: pct(PHOTO_CAR.groundY, H) }} aria-hidden data-testid="parking-car">
      <div className="pc-pool" />
      <div className="pc-drive">
        <div className="pc-shadow" />
        <div className="pc-flip">
          <div className="pc-pitch">
            {picture('pc-img', img)}
            {PHOTO_CAR.wheels.map((w, i) => (
              <div key={i} className="pc-wheel" style={{
                left: pct(w.cx - w.r, W), top: pct(w.cy - w.r, H), width: pct(2 * w.r, W),
                // внутри круга — тот же снимок целиком, сдвинутый так, чтобы колесо совпало с кузовом
                ['--iw' as string]: `${(W / (2 * w.r)) * 100}%`,
                ['--il' as string]: `${(-(w.cx - w.r) / (2 * w.r)) * 100}%`,
                ['--it' as string]: `${(-(w.cy - w.r) / (2 * w.r)) * 100}%`,
              }}>
                {picture('pc-wheel-img')}
              </div>
            ))}
            <span className="pc-lamp" style={{ left: pct(hx, W), top: pct(hy, H) }} />
            <span className="pc-beam" style={{ left: pct(hx, W), top: pct(hy, H) }} />
            {/* блик: элемент неподвижен и обрезан маской по машине, движется только градиент — так overlay смешивается с фото и не трогает фон */}
            <span className="pc-gloss" />
          </div>
        </div>
      </div>
    </div>
  )
}
