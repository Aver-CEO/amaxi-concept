import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { PRODUCTS } from '@amaxi/demo-data'
import { makeConfig, robotsTxt, sitemapPaths, sitemapXml, type SeoConfig } from './src/lib/seo.ts'

/**
 * SEO при сборке и в dev-сервере:
 *  - robots.txt и sitemap.xml строятся из одной конфигурации (src/lib/seo.ts);
 *  - в статический index.html подставляется meta robots — его видят роботы без JavaScript.
 * Пока не заданы VITE_SITE_URL и VITE_ALLOW_INDEXING=true, сайт целиком закрыт от индексации.
 */
function seoFiles(cfg: SeoConfig): Plugin {
  const robots = robotsTxt(cfg)
  const paths = sitemapPaths(cfg)
  const sitemap = paths.length ? sitemapXml(cfg, paths) : null
  return {
    name: 'amaxi-seo-files',
    transformIndexHtml(html) {
      // %AMAXI_SITE% - абсолютный адрес сайта для Open Graph (превью ссылок в мессенджерах видят только статический HTML)
      return html.replace('%AMAXI_ROBOTS%', cfg.allowIndexing ? 'index, follow' : 'noindex, nofollow').replaceAll('%AMAXI_SITE%', cfg.siteUrl)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.endsWith('/robots.txt')) { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end(robots); return }
        if (req.url?.endsWith('/sitemap.xml') && sitemap) { res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.end(sitemap); return }
        next()
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
  }
}

/**
 * GitHub Pages отдаёт 404.html на любой неизвестный адрес. Копия index.html открывает приложение,
 * а уже оно показывает нужную страницу: прямые ссылки на /catalog и /product/<id> работают и после F5.
 */
const SPA_ROUTES = [
  'catalog', 'service', 'cart', 'checkout', 'privacy', 'consent', 'account',
  'admin', ...['products', 'stock', 'transfers', 'history', 'import', 'requests'].map((p) => `admin/${p}`),
  ...PRODUCTS.map((p) => `product/${encodeURIComponent(p.id)}`),
]

function spaFallback(): Plugin {
  return {
    name: 'amaxi-spa-404',
    apply: 'build',
    writeBundle(options) {
      const dir = options.dir ?? 'dist'
      const index = join(dir, 'index.html')
      copyFileSync(index, join(dir, '404.html'))
      // GitHub Pages отдаёт /catalog из catalog.html с кодом 200: прямые ссылки и F5 без 404 в консоли.
      // Неизвестные адреса и товары, добавленные в браузере, по-прежнему открываются через 404.html.
      for (const route of SPA_ROUTES) {
        const file = join(dir, `${route}.html`)
        mkdirSync(dirname(file), { recursive: true })
        copyFileSync(index, file)
      }
    },
  }
}

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const seo = makeConfig({
    siteUrl: env.VITE_SITE_URL, allowIndexing: env.VITE_ALLOW_INDEXING,
    demoCatalog: env.VITE_DEMO_CATALOG, contactsConfirmed: env.VITE_CONTACTS_CONFIRMED,
  })
  // Серверный каталог (VITE_CATALOG=api или `vite --mode api`): сайт обращается к /api на своём же адресе,
  // dev-сервер и `vite preview` передают такие запросы локальному API (apps/api, по умолчанию 127.0.0.1:3001).
  const apiProxy = { '/api': { target: process.env.AMAXI_API_ORIGIN ?? 'http://127.0.0.1:3001', changeOrigin: false } }
  // Подпапка сайта: VITE_BASE=/amaxi-concept/ для GitHub Pages, по умолчанию корень.
  const base = env.VITE_BASE || '/'
  // Отладочная страница 3D-сцены нужна только в dev-сервере и в production-сборку не попадает.
  const input: Record<string, string> = { main: fileURLToPath(new URL('./index.html', import.meta.url)) }
  if (command === 'serve') input.bmwPreview = fileURLToPath(new URL('./bmw-preview.html', import.meta.url))
  return {
    base,
    server: { allowedHosts: true, proxy: apiProxy },
    preview: { proxy: apiProxy },
    plugins: [react(), tailwindcss(), seoFiles(seo), spaFallback()],
    build: {
      // Единственный крупный чанк — three.js (~190 КБ gzip: React Three Fiber использует всё пространство имён THREE).
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        input,
        output: {
          // Библиотеки — отдельными чанками: они меняются реже кода сайта и дольше живут в кэше браузера.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
              // (только ядро: загрузчик GLB остаётся отдельным чанком и грузится, лишь если задана модель)
              { name: 'three', test: /node_modules[\\/]three[\\/]build[\\/]/ },
            ],
          },
        },
      },
    },
  }
})
