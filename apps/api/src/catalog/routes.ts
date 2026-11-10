import type { FastifyPluginAsync } from 'fastify'
import { notFound } from '../http/errors'
import { availabilityQuerySchema, productIdParamsSchema, productQuerySchema, type CatalogRepository } from './types'

/** Публичные маршруты только для чтения. Изменяющих операций здесь нет. */
export const catalogRoutes = (repo: CatalogRepository): FastifyPluginAsync => async (app) => {
  app.get('/categories', async () => ({ items: await repo.listCategories() }))

  app.get('/products', async (req) => repo.searchProducts(productQuerySchema.parse(req.query)))

  app.get('/products/:id', async (req) => {
    const { id } = productIdParamsSchema.parse(req.params)
    const product = await repo.getProduct(id)
    if (!product) throw notFound('Товар не найден')
    return product
  })

  /** Доступность для проверки корзины: только доступное количество, без внутренних остатков. */
  app.get('/availability', async (req) => {
    const { ids } = availabilityQuerySchema.parse(req.query)
    return { items: await repo.getAvailability(ids) }
  })
}
