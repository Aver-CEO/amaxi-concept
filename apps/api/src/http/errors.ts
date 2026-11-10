import type { FastifyError, FastifyInstance } from 'fastify'
import { ZodError } from 'zod'

export class HttpError extends Error {
  constructor(readonly statusCode: number, readonly code: string, message: string) {
    super(message)
  }
}

export const notFound = (message = 'Не найдено') => new HttpError(404, 'NOT_FOUND', message)

type ErrorBody = { error: { code: string; message: string; details?: { path: string; message: string }[] } }

/** Единый формат ошибок. Внутренние детали (SQL, стек) клиенту не отдаются. */
export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler<FastifyError | Error>((err, req, reply) => {
    if (err instanceof ZodError) {
      const body: ErrorBody = {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Некорректные параметры запроса',
          details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      }
      return reply.status(400).send(body)
    }
    if (err instanceof HttpError) {
      return reply.status(err.statusCode).send({ error: { code: err.code, message: err.message } } satisfies ErrorBody)
    }
    const status = (err as FastifyError).statusCode
    if (status && status >= 400 && status < 500) {
      return reply.status(status).send({ error: { code: (err as FastifyError).code ?? 'BAD_REQUEST', message: err.message } } satisfies ErrorBody)
    }
    req.log.error({ err }, 'Необработанная ошибка')
    return reply.status(500).send({ error: { code: 'INTERNAL_ERROR', message: 'Внутренняя ошибка сервера' } } satisfies ErrorBody)
  })

  app.setNotFoundHandler((req, reply) => {
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: `Маршрут ${req.method} ${req.url.split('?')[0]} не найден` } } satisfies ErrorBody)
  })
}
