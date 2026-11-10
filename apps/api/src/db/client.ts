import pg from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import * as schema from './schema'

/** Общий тип БД: подходит и для node-postgres (сервер), и для PGlite (тесты). */
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

export function createDb(databaseUrl: string, poolMax: number) {
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    max: poolMax,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000, // защита от зависших запросов
  })
  const db = drizzle(pool, { schema }) as unknown as Db
  return { db, pool, close: () => pool.end() }
}

export { schema }
