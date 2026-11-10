import Fastify, { type FastifyServerOptions } from 'fastify'
import { catalogRoutes } from './catalog/routes'
import type { CatalogRepository } from './catalog/types'
import { registerErrorHandling } from './http/errors'

export type AppDeps = {
  catalog: CatalogRepository
  /** Проверка доступности БД для /api/health. */
  checkDatabase: () => Promise<boolean>
}

/**
 * Сборка приложения без запуска сервера (удобно для тестов через app.inject).
 * ВАЖНО: административных и изменяющих маршрутов здесь нет. Складские операции
 * (src/inventory/service.ts) будут открыты только после появления авторизации сотрудников.
 */
export function buildApp(deps: AppDeps, opts: FastifyServerOptions = {}) {
  const app = Fastify({
    bodyLimit: 64 * 1024,
    trustProxy: false,
    ...opts,
  })

  registerErrorHandling(app)

  app.addHook('onSend', async (_req, reply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('X-Frame-Options', 'DENY')
    reply.header('Referrer-Policy', 'no-referrer')
    reply.header('Cross-Origin-Resource-Policy', 'same-origin')
    if (!reply.hasHeader('Cache-Control')) reply.header('Cache-Control', 'no-store')
    return payload
  })

  app.get('/api/health', async (_req, reply) => {
    const db = await deps.checkDatabase().catch(() => false)
    return reply.status(db ? 200 : 503).send({ status: db ? 'ok' : 'degraded', database: db ? 'up' : 'down' })
  })

  app.register(catalogRoutes(deps.catalog), { prefix: '/api/catalog' })

  return app
}
