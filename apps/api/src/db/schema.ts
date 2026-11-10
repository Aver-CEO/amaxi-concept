/**
 * Схема PostgreSQL (Drizzle ORM). Источник для генерации миграций: `npm run db:generate -w @amaxi/api`.
 * Бизнес-ограничения дублируются CHECK-ограничениями БД — они страхуют от ошибок в коде и гонок.
 */
import { sql } from 'drizzle-orm'
import {
  bigint, boolean, char, check, index, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core'

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
const updatedAt = () => timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()

export const locationKind = pgEnum('location_kind', ['store', 'warehouse'])
export const movementType = pgEnum('movement_type', [
  'receipt', 'writeoff', 'transfer', 'reservation', 'reservation_release', 'sale', 'return', 'adjustment',
])
export const staffRole = pgEnum('staff_role', ['admin', 'staff'])
export const reservationStatus = pgEnum('reservation_status', ['active', 'released', 'fulfilled', 'expired'])

// ---------- Справочники ----------

export const storageLocations = pgTable('storage_locations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  kind: locationKind('kind').notNull(),
  isSellable: boolean('is_sellable').notNull().default(true),
  sort: integer('sort').notNull().default(0),
}, (t) => [check('storage_locations_id_format', sql`${t.id} ~ '^[a-z][a-z0-9_]{1,31}$'`)])

export const categories = pgTable('categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  parentId: uuid('parent_id').references((): AnyPgColumn => categories.id, { onDelete: 'restrict' }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  sort: integer('sort').notNull().default(0),
}, (t) => [
  index('categories_parent_idx').on(t.parentId),
  check('categories_slug_format', sql`${t.slug} ~ '^[a-z0-9][a-z0-9-]{0,63}$'`),
  check('categories_not_self_parent', sql`${t.parentId} IS NULL OR ${t.parentId} <> ${t.id}`),
])

export const brands = pgTable('brands', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
})

export const writeoffReasons = pgTable('writeoff_reasons', {
  code: text('code').primaryKey(),
  title: text('title').notNull(),
  isActive: boolean('is_active').notNull().default(true),
})

// ---------- Товары ----------

export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  article: text('article').notNull(),
  articleNorm: text('article_norm').notNull().unique(), // верхний регистр, без пробелов, дефисов, точек
  brandId: uuid('brand_id').notNull().references(() => brands.id, { onDelete: 'restrict' }),
  categoryId: uuid('category_id').notNull().references(() => categories.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  priceMinor: bigint('price_minor', { mode: 'number' }).notNull(), // копейки
  currency: char('currency', { length: 3 }).notNull().default('RUB'),
  isActive: boolean('is_active').notNull().default(true),
  version: integer('version').notNull().default(1), // оптимистическая блокировка правок
  createdAt: createdAt(),
  updatedAt: updatedAt(),
}, (t) => [
  index('products_category_idx').on(t.categoryId),
  index('products_brand_idx').on(t.brandId),
  index('products_name_trgm_idx').using('gin', sql`${t.name} gin_trgm_ops`),
  check('products_price_non_negative', sql`${t.priceMinor} >= 0`),
  check('products_name_not_blank', sql`length(btrim(${t.name})) > 0`),
])

export const productOemNumbers = pgTable('product_oem_numbers', {
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  oem: text('oem').notNull(),
  oemNorm: text('oem_norm').notNull(),
}, (t) => [primaryKey({ columns: [t.productId, t.oemNorm] }), index('product_oem_norm_idx').on(t.oemNorm)])

export const productAttributes = pgTable('product_attributes', {
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  value: text('value').notNull(),
  sort: integer('sort').notNull().default(0),
}, (t) => [primaryKey({ columns: [t.productId, t.name] })])

// ---------- Сотрудники (авторизация — следующий этап) ----------

export const staffUsers = pgTable('staff_users', {
  id: uuid('id').primaryKey().defaultRandom(),
  login: text('login').notNull(),
  fullName: text('full_name').notNull(),
  passwordHash: text('password_hash').notNull(), // argon2id; открытые пароли не хранятся
  role: staffRole('role').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: createdAt(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
}, (t) => [uniqueIndex('staff_users_login_lower_idx').on(sql`lower(${t.login})`)])

export const staffSessions = pgTable('staff_sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').notNull().references(() => staffUsers.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(), // в БД только хэш токена
  createdAt: createdAt(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  ip: text('ip'),
  userAgent: text('user_agent'),
}, (t) => [index('staff_sessions_user_idx').on(t.userId)])

// ---------- Склад ----------

export const stockLevels = pgTable('stock_levels', {
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  locationId: text('location_id').notNull().references(() => storageLocations.id, { onDelete: 'restrict' }),
  onHand: integer('on_hand').notNull().default(0),
  reserved: integer('reserved').notNull().default(0),
  updatedAt: updatedAt(),
}, (t) => [
  primaryKey({ columns: [t.productId, t.locationId] }),
  index('stock_levels_location_idx').on(t.locationId),
  check('stock_levels_on_hand_non_negative', sql`${t.onHand} >= 0`),
  check('stock_levels_reserved_non_negative', sql`${t.reserved} >= 0`),
  check('stock_levels_reserved_le_on_hand', sql`${t.reserved} <= ${t.onHand}`),
])

export const reservations = pgTable('reservations', {
  id: uuid('id').primaryKey().defaultRandom(),
  status: reservationStatus('status').notNull().default('active'),
  reference: text('reference'), // номер заказа — появится вместе с таблицей заказов
  expiresAt: timestamp('expires_at', { withTimezone: true }),
  createdBy: uuid('created_by').references(() => staffUsers.id, { onDelete: 'restrict' }),
  createdAt: createdAt(),
})

export const reservationLines = pgTable('reservation_lines', {
  reservationId: uuid('reservation_id').notNull().references(() => reservations.id, { onDelete: 'cascade' }),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  locationId: text('location_id').notNull().references(() => storageLocations.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
}, (t) => [
  primaryKey({ columns: [t.reservationId, t.productId, t.locationId] }),
  check('reservation_lines_quantity_positive', sql`${t.quantity} > 0`),
])

/** Журнал складских движений. Только INSERT: UPDATE/DELETE/TRUNCATE запрещены триггером (миграция 0002). */
export const stockMovements = pgTable('stock_movements', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  publicId: uuid('public_id').notNull().unique().defaultRandom(),
  productId: uuid('product_id').notNull().references(() => products.id, { onDelete: 'restrict' }),
  type: movementType('type').notNull(),
  fromLocationId: text('from_location_id').references(() => storageLocations.id, { onDelete: 'restrict' }),
  toLocationId: text('to_location_id').references(() => storageLocations.id, { onDelete: 'restrict' }),
  quantity: integer('quantity').notNull(),
  // остатки после операции — для сверки журнала с текущим состоянием
  fromOnHandAfter: integer('from_on_hand_after'),
  fromReservedAfter: integer('from_reserved_after'),
  toOnHandAfter: integer('to_on_hand_after'),
  toReservedAfter: integer('to_reserved_after'),
  reasonCode: text('reason_code').references(() => writeoffReasons.code, { onDelete: 'restrict' }),
  comment: text('comment'),
  reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'restrict' }),
  actorId: uuid('actor_id').references(() => staffUsers.id, { onDelete: 'restrict' }), // NULL — системная операция
  idempotencyKey: text('idempotency_key').unique(),
  createdAt: createdAt(),
}, (t) => [
  index('stock_movements_product_created_idx').on(t.productId, t.createdAt.desc()),
  index('stock_movements_type_created_idx').on(t.type, t.createdAt.desc()),
  check('stock_movements_quantity_positive', sql`${t.quantity} > 0`),
  check('stock_movements_distinct_locations', sql`${t.fromLocationId} IS NULL OR ${t.toLocationId} IS NULL OR ${t.fromLocationId} <> ${t.toLocationId}`),
  check('stock_movements_locations_by_type', sql`CASE ${t.type}
    WHEN 'receipt' THEN ${t.fromLocationId} IS NULL AND ${t.toLocationId} IS NOT NULL
    WHEN 'return' THEN ${t.fromLocationId} IS NULL AND ${t.toLocationId} IS NOT NULL
    WHEN 'transfer' THEN ${t.fromLocationId} IS NOT NULL AND ${t.toLocationId} IS NOT NULL
    ELSE ${t.fromLocationId} IS NOT NULL AND ${t.toLocationId} IS NULL
  END`),
  check('stock_movements_writeoff_has_reason', sql`${t.type} <> 'writeoff' OR ${t.reasonCode} IS NOT NULL`),
  check('stock_movements_comment_length', sql`${t.comment} IS NULL OR length(${t.comment}) <= 500`),
  check('stock_movements_idempotency_key_length', sql`${t.idempotencyKey} IS NULL OR length(${t.idempotencyKey}) BETWEEN 8 AND 128`),
])

/** Журнал изменений карточек, цен, ролей. Только INSERT (миграция 0002). */
export const auditLog = pgTable('audit_log', {
  id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
  actorId: uuid('actor_id').references(() => staffUsers.id, { onDelete: 'restrict' }),
  action: text('action').notNull(),
  entity: text('entity').notNull(),
  entityId: text('entity_id'),
  before: jsonb('before'),
  after: jsonb('after'),
  ip: text('ip'),
  createdAt: createdAt(),
}, (t) => [index('audit_log_entity_idx').on(t.entity, t.entityId, t.createdAt.desc())])
