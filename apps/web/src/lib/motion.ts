import type { Variants } from 'motion/react'

/**
 * Появление сеток карточек при прокрутке: короткий каскад, один раз.
 * MotionConfig reducedMotion="user" в App убирает сдвиг для пользователей с уменьшенным движением.
 */
export const revealList: Variants = { hidden: {}, show: { transition: { staggerChildren: 0.05 } } }
export const revealItem: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.2, 0.7, 0.2, 1] } },
}
/** Срабатывает, когда сетка на 15% в зоне видимости; повторно не проигрывается. */
export const revealViewport = { once: true, amount: 0.15 } as const
