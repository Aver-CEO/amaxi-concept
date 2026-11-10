import { fileURLToPath } from 'node:url'
import { sql } from 'drizzle-orm'
import { buildApp } from './app'
import { createCatalogRepository } from './catalog/repository'
import { loadConfig, loadDotEnvIfPresent } from './config'
import { createDb } from './db/client'

// .env ищется рядом с пакетом apps/api (и из src, и из dist)
loadDotEnvIfPresent(fileURLToPath(new URL('../.env', import.meta.url)))
const cfg = loadConfig()
const { db, close } = createDb(cfg.DATABASE_URL, cfg.DB_POOL_MAX)

const app = buildApp(
  {
    catalog: createCatalogRepository(db),
    checkDatabase: async () => {
      await db.execute(sql`select 1`)
      return true
    },
  },
  {
    logger: {
      level: cfg.LOG_LEVEL,
      // не пишем в логи заголовки авторизации и cookie
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
  },
)

const shutdown = async (signal: string) => {
  app.log.info({ signal }, 'Остановка API')
  await app.close()
  await close()
  process.exit(0)
}
process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

app.listen({ host: cfg.API_HOST, port: cfg.API_PORT }).catch((err) => {
  app.log.error(err)
  process.exit(1)
})
