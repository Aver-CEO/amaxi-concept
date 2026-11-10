/**
 * Тестовая база на PGlite — PostgreSQL 17, собранный в WebAssembly и работающий внутри процесса.
 * Позволяет прогнать настоящие миграции, CHECK-ограничения и триггеры без установки PostgreSQL.
 * Ограничение: одно соединение, транзакции выполняются по очереди — для проверки
 * настоящей параллельности нужен отдельный тест на реальном сервере (inventory.pg.test.ts).
 */
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from '../db/schema'
import type { Db } from '../db/client'
import { migrationsFolder } from '../db/migrate'

export async function createTestDb() {
  const client = new PGlite({ extensions: { pg_trgm } })
  const db = drizzle(client, { schema })
  await migrate(db, { migrationsFolder: migrationsFolder() })
  return { db: db as unknown as Db, client, close: () => client.close() }
}
