import type { ReactNode, SVGProps } from 'react'

/**
 * Иконки сайта: 24x24, контур currentColor, толщина 1.75, без заливок.
 * Только функциональные: связь, поиск, корзина, управление, статусы, способы получения.
 */
export type IconProps = Omit<SVGProps<SVGSVGElement>, 'children'> & { size?: number }

function base(paths: ReactNode, displayName: string) {
  const Icon = ({ size = 20, className, ...rest }: IconProps) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className={className} {...rest}>
      {paths}
    </svg>
  )
  Icon.displayName = displayName
  return Icon
}

export const IconPhone = base(
  <path d="M6.5 3.5h3l1.5 4-2 1.5a11 11 0 0 0 6 6l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 4.5 5.5a2 2 0 0 1 2-2z" />,
  'IconPhone',
)

export const IconWhatsApp = base(
  <>
    <path d="M4 20l1.2-3.6A8 8 0 1 1 8 19z" />
    <path d="M9 9.5c0 2.5 2.5 5 5 5l1.2-1.2-1.7-.8-.8.8a4 4 0 0 1-2.5-2.5l.8-.8-.8-1.7z" />
  </>,
  'IconWhatsApp',
)

export const IconSearch = base(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </>,
  'IconSearch',
)

export const IconCart = base(
  <>
    <path d="M3 4h2.5l2.2 10.5h10.6L20.5 7H6.6" />
    <circle cx="9" cy="19" r="1.25" />
    <circle cx="17" cy="19" r="1.25" />
  </>,
  'IconCart',
)

export const IconMenu = base(<path d="M4 7h16M4 12h16M4 17h16" />, 'IconMenu')

export const IconClose = base(<path d="M6 6l12 12M18 6L6 18" />, 'IconClose')

export const IconPlus = base(<path d="M12 5v14M5 12h14" />, 'IconPlus')

export const IconMinus = base(<path d="M5 12h14" />, 'IconMinus')

export const IconTrash = base(
  <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5" />,
  'IconTrash',
)

/** Спиннер: вращение задаётся классом animate-spin снаружи. */
export const IconSpinner = base(<path d="M12 3.5a8.5 8.5 0 1 0 8.5 8.5" />, 'IconSpinner')

export const IconAlert = base(
  <>
    <path d="M12 4L21 19.5H3z" />
    <path d="M12 10v4M12 17h.01" />
  </>,
  'IconAlert',
)

export const IconPin = base(
  <>
    <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z" />
    <circle cx="12" cy="10" r="2.25" />
  </>,
  'IconPin',
)

export const IconClock = base(
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </>,
  'IconClock',
)

export const IconTruck = base(
  <>
    <path d="M2.5 6h11v10h-11zM13.5 9.5h4l3 3.5V16h-7" />
    <circle cx="6.5" cy="17.5" r="1.75" />
    <circle cx="17" cy="17.5" r="1.75" />
  </>,
  'IconTruck',
)

export const IconStore = base(
  <>
    <path d="M4 10v10h16V10M3 10l1.5-5.5h15L21 10z" />
    <path d="M10 20v-5h4v5" />
  </>,
  'IconStore',
)
