/**
 * Визуал первого экрана: фотография + техничная сетка.
 *
 * Фото: Unsplash, автор @oneminch — https://unsplash.com/photos/Be9l24zYaa4
 * Лицензия Unsplash License (бесплатное коммерческое использование, атрибуция не обязательна).
 * Файл: public/hero/hero-car.webp (1600×1066, WebP, 63 КБ). Атмосферный снимок, а не фото товара AMAXI.
 *
 * Производительность: анимируются только transform и opacity (композитор браузера),
 * параллакс — через motion values без перерисовок React. При уменьшенном движении всё статично.
 */
import { motion, useTransform, type MotionValue } from 'motion/react'

type Props = { mx: MotionValue<number>; scrollY: MotionValue<number> }

export const HERO_PHOTO = '/hero/hero-car.webp'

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
            <img src={HERO_PHOTO} alt="" width={1600} height={1066} decoding="async" fetchPriority="high" className="hero-photo absolute inset-0 h-full w-full" />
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

/** Подпись к фото: автор и источник. */
export function PhotoCredit() {
  return (
    <a href="https://unsplash.com/photos/Be9l24zYaa4" target="_blank" rel="noreferrer noopener"
      className="absolute bottom-24 right-4 z-10 hidden text-[11px] text-ink-400 transition hover:text-white sm:right-6 lg:bottom-28 lg:block">
      Фото: @oneminch, Unsplash
    </a>
  )
}
