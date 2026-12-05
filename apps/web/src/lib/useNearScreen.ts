import { useEffect, useState, type RefObject } from 'react'

/**
 * true, когда элемент подошёл к экрану (с запасом margin). Срабатывает один раз:
 * тяжёлые 3D-модели начинают грузиться только перед показом блока.
 */
export function useNearScreen(ref: RefObject<Element | null>, margin = '200px'): boolean {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    const el = ref.current
    if (near || !el) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { setNear(true); io.disconnect() }
    }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, margin, near])
  return near
}

/** Узкий экран или просьба уменьшить движение: вместо 3D показываем статичную картинку. */
export const prefersStatic3D = () =>
  window.matchMedia('(width < 768px)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches
