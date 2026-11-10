/**
 * Фон первого экрана: графит + атмосферное фото + тонкая сетка. Главный объект экрана — поиск, фон ему не конкурирует.
 *
 * Фото: Unsplash, автор @oneminch — https://unsplash.com/photos/Be9l24zYaa4
 * Лицензия Unsplash License: бесплатное коммерческое использование, атрибуция не обязательна (сведения — docs/ASSETS.md).
 * Файлы public/hero/: hero-car-{960,1600}.{avif,webp}. Атмосферный снимок, а не фото товара AMAXI.
 *
 * Производительность: фото статичное (без анимации, параллакса и CSS-фильтров), приглушено градиентами;
 * это главный элемент первого экрана (LCP) — без lazy-loading, fetchPriority="high".
 */
const SRC = (w: number, ext: 'avif' | 'webp') => `/hero/hero-car-${w}.${ext} ${w}w`
const SIZES = '100vw'

export function HeroVisual() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden bg-ink-950" aria-hidden>
      <picture>
        <source type="image/avif" srcSet={`${SRC(960, 'avif')}, ${SRC(1600, 'avif')}`} sizes={SIZES} />
        <source type="image/webp" srcSet={`${SRC(960, 'webp')}, ${SRC(1600, 'webp')}`} sizes={SIZES} />
        <img src="/hero/hero-car-1600.webp" alt="" width={1600} height={1066} decoding="async" fetchPriority="high" className="hero-bg-photo absolute inset-0 h-full w-full object-cover" />
      </picture>
      <div className="hero-bg-shade absolute inset-0" />
      <div className="hero-grid-tech absolute inset-0" />
      <div className="hero-bg-accent absolute inset-x-0 bottom-0 h-px" />
    </div>
  )
}
