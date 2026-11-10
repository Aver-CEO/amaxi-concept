/**
 * Модель складского учёта (только типы и контракты).
 *
 * ВАЖНО: это проект будущей серверной системы. В браузере остатки НЕ изменяются:
 * корзина ничего не резервирует, а localStorage не является складской базой.
 * Реальный учёт — отдельный backend + PostgreSQL с транзакциями и контролем
 * конкурентных операций.
 *
 * Эскиз схемы PostgreSQL (для следующего этапа):
 *
 *   storage_locations(id text PK, name text, kind text)            -- 'store' | 'warehouse'
 *   products(id uuid PK, article text UNIQUE, ...)
 *   stock_levels(product_id, location_id, on_hand int CHECK (on_hand >= 0),
 *                reserved int CHECK (reserved >= 0 AND reserved <= on_hand),
 *                version int, PRIMARY KEY (product_id, location_id))
 *   stock_movements(id uuid PK, product_id, type, from_location_id, to_location_id,
 *                   quantity int CHECK (quantity > 0), actor, reason, document_ref, created_at)
 *   reservations(id uuid PK, order_ref, status, expires_at, idempotency_key UNIQUE)
 *   reservation_lines(reservation_id, product_id, location_id, quantity)
 *
 * Резервирование и перемещение выполняются в транзакции:
 *   SELECT ... FROM stock_levels WHERE product_id = $1 AND location_id = $2 FOR UPDATE;
 *   затем UPDATE + INSERT в stock_movements (журнал не изменяется задним числом).
 */

export type LocationId = 'store' | 'warehouse'

export interface StorageLocation {
  id: LocationId
  name: string
}

export const LOCATIONS: StorageLocation[] = [
  { id: 'store', name: 'Магазин' },
  { id: 'warehouse', name: 'Склад' },
]

/** Остаток товара в одном месте хранения. */
export interface StockLevel {
  productId: string
  locationId: LocationId
  onHand: number
  reserved: number
}

/** Доступное количество = физический остаток − резерв (не меньше нуля). */
export const availableOf = (s: Pick<StockLevel, 'onHand' | 'reserved'>): number => Math.max(0, s.onHand - s.reserved)

export type MovementType =
  | 'receipt' // поступление
  | 'transfer' // перемещение между местами
  | 'reservation' // постановка резерва
  | 'reservation_release' // снятие резерва
  | 'sale' // списание при продаже
  | 'writeoff' // списание (брак, потеря)
  | 'adjustment' // корректировка по инвентаризации

/** Запись неизменяемой истории операций. */
export interface StockMovement {
  id: string
  productId: string
  type: MovementType
  fromLocationId?: LocationId
  toLocationId?: LocationId
  quantity: number
  createdAt: string // ISO 8601
  actor: string
  reason?: string
  comment?: string
  documentRef?: string
  /** Для корректировки: физический остаток до и после операции. */
  before?: number
  after?: number
}

export interface ReservationLine {
  productId: string
  quantity: number
  locationId?: LocationId // если не указано — сервер выбирает место
}

export interface ReservationRequest {
  orderRef: string
  lines: ReservationLine[]
  idempotencyKey: string // защита от повторной отправки
  ttlSeconds?: number
}

export interface Reservation {
  id: string
  orderRef: string
  status: 'active' | 'released' | 'fulfilled' | 'expired'
  lines: Required<ReservationLine>[]
  expiresAt?: string
}

export interface TransferCommand {
  productId: string
  from: LocationId
  to: LocationId
  quantity: number
  actor: string
  reason?: string
}

/** Контракт будущего backend-сервиса. */
export interface InventoryService {
  getStock(productId: string): Promise<StockLevel[]>
  listMovements(productId: string, limit?: number): Promise<StockMovement[]>
  reserve(req: ReservationRequest): Promise<Reservation>
  releaseReservation(reservationId: string): Promise<void>
  transfer(cmd: TransferCommand): Promise<StockMovement>
}

export const totalAvailable = (levels: StockLevel[]): number => levels.reduce((n, l) => n + availableOf(l), 0)
