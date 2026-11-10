import { z } from 'zod'

// ---------- Входные данные (всё, что приходит от клиента, проверяется) ----------

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/, 'недопустимый идентификатор')
const priceRub = z.coerce.number().int('цена — целое число рублей').min(0).max(100_000_000)
const bool = z.enum(['true', 'false', '1', '0']).transform((v) => v === 'true' || v === '1')

export const productQuerySchema = z
  .object({
    q: z.string().trim().max(100, 'не более 100 символов').optional(),
    category: slug.optional(),
    subcategory: slug.optional(),
    brand: z
      .string()
      .max(500)
      .transform((s) => [...new Set(s.split(',').map((b) => b.trim()).filter(Boolean))])
      .pipe(z.array(z.string().max(60)).max(20, 'не более 20 брендов'))
      .optional(),
    minPrice: priceRub.optional(),
    maxPrice: priceRub.optional(),
    inStock: bool.optional(),
    sort: z.enum(['name-asc', 'name-desc', 'price-asc', 'price-desc']).default('name-asc'),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(24),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    message: 'minPrice не может быть больше maxPrice',
    path: ['minPrice'],
  })

export type ProductQuery = z.infer<typeof productQuerySchema>

export const productIdParamsSchema = z.object({ id: z.uuid('id должен быть UUID') })

export const availabilityQuerySchema = z.object({
  ids: z
    .string()
    .max(4000)
    .transform((s) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))])
    .pipe(z.array(z.uuid('id должен быть UUID')).min(1, 'укажите хотя бы один id').max(100, 'не более 100 товаров за запрос')),
})

// ---------- Ответы публичного API ----------
// Публично отдаётся только ДОСТУПНОЕ количество. Физический остаток и резервы — служебные данные админки.

export type Money = { amountMinor: number; currency: string }
export type CategoryRef = { slug: string; title: string }

export type ProductListItem = {
  id: string
  article: string
  name: string
  brand: string
  category: CategoryRef
  subcategory: CategoryRef | null
  price: Money
  available: number
}

export type ProductDetail = ProductListItem & {
  description: string
  oem: string[]
  attributes: { name: string; value: string }[]
  availability: { locationId: string; name: string; available: number }[]
  compatibility: 'unknown' // применимость к автомобилям не хранится — требуется проверка специалистом
}

export type CategoryNode = { id: string; slug: string; title: string; productCount: number; children: CategoryNode[] }

export type ProductPage = { items: ProductListItem[]; total: number; page: number; pageSize: number }

export interface CatalogRepository {
  listCategories(): Promise<CategoryNode[]>
  searchProducts(query: ProductQuery): Promise<ProductPage>
  getProduct(id: string): Promise<ProductDetail | null>
  getAvailability(ids: string[]): Promise<{ productId: string; available: number }[]>
}
