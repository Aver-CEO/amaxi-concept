/// <reference types="vite/client" />

/** Переменные SEO-конфигурации (docs/SEO.md). Все необязательны. */
interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string
  /** База сборки, например /amaxi-concept/ для GitHub Pages (vite.config.ts). */
  readonly VITE_BASE?: string
  readonly VITE_ALLOW_INDEXING?: string
  readonly VITE_DEMO_CATALOG?: string
  readonly VITE_CONTACTS_CONFIRMED?: string
  /** api - каталог с сервера (apps/api); иначе - демо-каталог в браузере (src/catalog/mode.ts). */
  readonly VITE_CATALOG?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
