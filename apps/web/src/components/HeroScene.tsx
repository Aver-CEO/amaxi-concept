/**
 * Визуал первого экрана: фотография + техничная сетка.
 *
 * Фото: Unsplash, автор @oneminch — https://unsplash.com/photos/Be9l24zYaa4
 * Лицензия Unsplash License: бесплатное коммерческое использование, атрибуция не обязательна.
 * Скачано напрямую с CDN images.unsplash.com (не через Unsplash API) — подробности в docs/ASSETS.md.
 * Файлы public/hero/: hero-car-{960,1600}.{avif,webp} — браузер выбирает формат и размер (AVIF в ~5 раз легче WebP).
 * Атмосферный снимок, а не фото товара AMAXI.
 *
 * Производительность: фото — главный элемент первого экрана (LCP), поэтому без lazy-loading и с fetchPriority="high".
 * Анимируются только transform и opacity, параллакс — через motion values без перерисовок React.
 * При уменьшенном движении всё статично.
 */
import { motion, useTransform, type MotionValue } from 'motion/react'

type Props = { mx: MotionValue<number>; scrollY: MotionValue<number> }

const SRC = (w: number, ext: 'avif' | 'webp') => `/hero/hero-car-${w}.${ext} ${w}w`
/** Ширина отрисовки: на десктопе ~2/3 экрана, на телефоне фото увеличено (кадрирование под фару). */
const SIZES = '(min-width: 1024px) 70vw, 190vw'

export function HeroVisual({ mx, scrollY }: Props) {
  const photoX = useTransform(mx, (n) => n * -10)

  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
      <div className="hero-base absolute inset-0" />

      {/* фотография: справа на десктопе, вверху фоном на телефоне */}
      <motion.div className="hero-photo-wrap" style={{ x: photoX, y: scrollY }}>
        {/* внешний блок — позиционирование (CSS transform), внутренний — анимация появления (Motion transform) */}
        <div className="hero-photo-box">
          <motion.div className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ opacity: { duration: 0.9, ease: 'easeOut' }, scale: { duration: 1.8, ease: [0.2, 0.7, 0.2, 1] } }}>
            <picture>
              <source type="image/avif" srcSet={`${SRC(960, 'avif')}, ${SRC(1600, 'avif')}`} sizes={SIZES} />
              <source type="image/webp" srcSet={`${SRC(960, 'webp')}, ${SRC(1600, 'webp')}`} sizes={SIZES} />
              <img src="/hero/hero-car-1600.webp" alt="" width={1600} height={1066} decoding="async" fetchPriority="high" className="hero-photo absolute inset-0 h-full w-full" />
            </picture>
            <div className="hero-glow absolute" />
            <motion.span className="hero-bracket absolute hidden lg:block" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 1 }} />
          </motion.div>
        </div>
        <div className="hero-photo-grade absolute inset-0" />
      </motion.div>

      <div className="hero-grid-tech absolute inset-0" />
      <div className="hero-shade absolute inset-0" />
    </div>
  )
}
