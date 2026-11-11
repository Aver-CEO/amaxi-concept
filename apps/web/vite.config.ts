import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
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
      return html.replace('%AMAXI_ROBOTS%', cfg.allowIndexing ? 'index, follow' : 'noindex, nofollow')
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url === '/robots.txt') { res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end(robots); return }
        if (req.url === '/sitemap.xml' && sitemap) { res.setHeader('Content-Type', 'application/xml; charset=utf-8'); res.end(sitemap); return }
        next()
      })
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const seo = makeConfig({
    siteUrl: env.VITE_SITE_URL, allowIndexing: env.VITE_ALLOW_INDEXING,
    demoCatalog: env.VITE_DEMO_CATALOG, contactsConfirmed: env.VITE_CONTACTS_CONFIRMED,
  })
  return {
    plugins: [react(), tailwindcss(), seoFiles(seo)],
    build: {
      // Единственный крупный чанк — three.js (~190 КБ gzip: React Three Fiber использует всё пространство имён THREE).
      // Он ленивый: загружается только на странице «Автосервис» и только при наличии WebGL.
      chunkSizeWarningLimit: 800,
      rolldownOptions: {
        output: {
          // Библиотеки — отдельными чанками: они меняются реже кода сайта и дольше живут в кэше браузера.
          codeSplitting: {
            groups: [
              { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
              { name: 'motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/ },
              // three.js загружается только на странице автосервиса (динамический import в ServiceHero3D)
              // (только ядро: загрузчик GLB остаётся отдельным чанком и грузится, лишь если задана модель)
              { name: 'three', test: /node_modules[\\/]three[\\/]build[\\/]/ },
            ],
          },
        },
      },
    },
  }
})
