import { useEffect, useState, type AnchorHTMLAttributes, type MouseEvent } from 'react'

/** Минимальный маршрутизатор на History API (без внешних зависимостей). */
const EVT = 'amaxi:nav'

/**
 * Сайт может жить в подпапке (GitHub Pages: /amaxi-concept/). Внутри приложения пути без базы («/catalog»),
 * в адресной строке и в href ссылок с базой («/amaxi-concept/catalog»).
 */
const BASE = import.meta.env.BASE_URL.replace(/\/+$/, '') // '' для корня

/** Путь приложения → адрес с базой. Внешние адреса и якоря «#...» не меняются. */
export function withBase(path: string): string {
  if (!BASE || !path.startsWith('/') || path.startsWith('//')) return path
  return BASE + path
}

/** Адрес из строки браузера → путь приложения без базы. */
export function stripBase(pathname: string): string {
  if (!BASE) return pathname
  if (pathname === BASE) return '/'
  return pathname.startsWith(BASE + '/') ? pathname.slice(BASE.length) : pathname
}

/** Файл из public/ с учётом базы: asset('hero/a.webp'). */
export const asset = (file: string) => import.meta.env.BASE_URL + file.replace(/^\/+/, '')

function useLocationPart(read: () => string): string {
  const [v, setV] = useState(read)
  useEffect(() => {
    const f = () => setV(read())
    window.addEventListener('popstate', f)
    window.addEventListener(EVT, f)
    return () => { window.removeEventListener('popstate', f); window.removeEventListener(EVT, f) }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return v
}

export const usePath = () => useLocationPart(() => stripBase(window.location.pathname))
export const useSearch = () => useLocationPart(() => window.location.search)

export function scrollToHash(hash: string) {
  window.setTimeout(() => {
    if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    else window.scrollTo({ top: 0 })
  }, 60)
}

export function navigate(to: string) {
  const hashAt = to.indexOf('#')
  const hash = hashAt >= 0 ? to.slice(hashAt + 1) : ''
  const rest = hashAt >= 0 ? to.slice(0, hashAt) : to
  const target = (rest ? withBase(rest) : window.location.pathname + window.location.search) + (hash ? `#${hash}` : '')
  const current = window.location.pathname + window.location.search + window.location.hash
  if (target !== current) window.history.pushState(null, '', target)
  window.dispatchEvent(new Event(EVT))
  scrollToHash(hash)
}

/** Меняет адрес без новой записи в истории и без прокрутки (для фильтров). */
export function replaceSearch(search: string) {
  const url = window.location.pathname + search
  if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url)
  window.dispatchEvent(new Event(EVT))
}

export function Link({ href, onClick, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  const handle = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    navigate(href)
  }
  return <a href={withBase(href)} onClick={handle} {...rest}>{children}</a>
}

/** decodeURIComponent без исключения: битый адрес (например, «%E0%A4%A») не должен ронять страницу. */
export function safeDecode(s: string): string {
  try { return decodeURIComponent(s) } catch { return s }
}
