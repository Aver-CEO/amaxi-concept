import { defineConfig } from 'drizzle-kit'

// Генерация миграций не требует подключения к БД.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  strict: true,
  verbose: true,
})
