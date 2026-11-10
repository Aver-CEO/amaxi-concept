import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_HOST: z.string().min(1).default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  DATABASE_URL: z
    .string({ error: 'не задан (см. apps/api/.env.example)' })
    .regex(/^postgres(ql)?:\/\/.+/, 'должен начинаться с postgres:// или postgresql://'),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
})

export type Config = z.infer<typeof envSchema>

export class ConfigError extends Error {}

/** Читает и проверяет переменные окружения. Секреты в коде не хранятся. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env)
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || 'env'}: ${i.message}`)
    throw new ConfigError(`Некорректная конфигурация окружения:\n${lines.join('\n')}`)
  }
  const cfg = parsed.data
  if (cfg.NODE_ENV === 'production' && /CHANGE_ME/.test(cfg.DATABASE_URL)) {
    throw new ConfigError('DATABASE_URL содержит заглушку CHANGE_ME — задайте реальные учётные данные.')
  }
  return cfg
}

/** Загружает .env, если файл есть (встроенная возможность Node.js, без сторонних пакетов). */
export function loadDotEnvIfPresent(path: string): void {
  try {
    process.loadEnvFile(path)
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
  }
}
