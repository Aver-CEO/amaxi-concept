/// <reference types="vite/client" />

/** Переменные SEO-конфигурации (docs/SEO.md). Все необязательны. */
interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string
  readonly VITE_ALLOW_INDEXING?: string
  readonly VITE_DEMO_CATALOG?: string
  readonly VITE_CONTACTS_CONFIRMED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
