/**
 * Источник каталога на сайте.
 *  - demo (по умолчанию): тестовые товары из @amaxi/demo-data и остатки из localStorage (общие с демо-админкой);
 *  - api: товары, поиск, фильтры и наличие читаются с сервера (apps/api) по относительному пути /api/catalog -
 *    на одном домене с сайтом через reverse proxy; в dev-сервере Vite - через прокси (vite.config.ts).
 * Переключается переменной сборки VITE_CATALOG=api (apps/web/.env.example) или режимом Vite `--mode api`
 * (скрипты dev:catalog-api и build:catalog-api). Админка в режиме api по-прежнему демонстрационная и локальная:
 * серверные операции склада появятся вместе с авторизацией сотрудников.
 */
export const CATALOG_MODE: 'demo' | 'api' = import.meta.env.VITE_CATALOG === 'api' || import.meta.env.MODE === 'api' ? 'api' : 'demo'
export const isApiCatalog = CATALOG_MODE === 'api'
