/**
 * Применяет миграции из apps/api/drizzle к базе из DATABASE_URL.
 * Запуск: npm run db:migrate (из корня или из apps/api).
 */
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { loadConfig, loadDotEnvIfPresent } from '../config'

/** Папка миграций: работает и из исходников (src/db), и из сборки (dist). */
export function migrationsFolder(): string {
  for (const rel of ['../../drizzle', '../drizzle']) {
    const p = fileURLToPath(new URL(rel, import.meta.url))
    if (existsSync(p)) return p
  }
  throw new Error('Не найдена папка миграций apps/api/drizzle')
}

async function main() {
  loadDotEnvIfPresent(fileURLToPath(new URL('../../.env', import.meta.url)))
  loadDotEnvIfPresent(fileURLToPath(new URL('../.env', import.meta.url)))
  const cfg = loadConfig()
  const pool = new pg.Pool({ connectionString: cfg.DATABASE_URL, max: 1 })
  try {
    await migrate(drizzle(pool), { migrationsFolder: migrationsFolder() })
    console.log('Миграции применены.')
  } finally {
    await pool.end()
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e)
    process.exit(1)
  })
}
