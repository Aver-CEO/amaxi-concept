/**
 * Бизнес-логика складских операций. Чистые функции без обращения к браузеру и хранилищу.
 * ВСЕ изменения остатков проходят через applyOperation — UI не правит числа напрямую.
 * В демо состояние живёт в localStorage; в продакшене эту же логику выполняет сервер в транзакции.
 */
import { availableOf, type LocationId, type MovementType, type StockLevel, type StockMovement } from './inventory'

export const LOW_STOCK_THRESHOLD = 5
export const MAX_QUANTITY = 1_000_000
export const MAX_HISTORY = 500

export type ProductEdit = Partial<{ name: string; brand: string; price: number; description: string; article: string }>

/** Товар, добавленный в каталог через импорт (в дополнение к исходному каталогу). */
export interface AddedProduct {
  id: string
  article: string
  name: string
  brand: string
  category: string // slug категории
  sub: string // slug подкатегории или ''
  price: number // ₽, целое
  createdAt: string
  source: string // имя файла импорта
}

export interface InventoryState {
  schemaVersion: number
  stock: StockLevel[]
  movements: StockMovement[] // новые записи — в начале
  productEdits: Record<string, ProductEdit>
  /** Товары, добавленные импортом. Необязательно: серверная часть каталога хранит товары в своей БД. */
  addedProducts?: AddedProduct[]
}

export type Operation =
  | { type: 'receipt'; productId: string; locationId: LocationId; quantity: number; comment?: string }
  | { type: 'writeoff'; productId: string; locationId: LocationId; quantity: number; reason: string; comment?: string }
  | { type: 'transfer'; productId: string; from: LocationId; to: LocationId; quantity: number; comment?: string }
  | { type: 'reservation' | 'reservation_release'; productId: string; locationId: LocationId; quantity: number; comment?: string }
  /** Корректировка по инвентаризации или импорту: установить физический остаток на месте хранения. */
  | { type: 'adjustment'; productId: string; locationId: LocationId; onHand: number; reason: string; comment?: string }

/** Операции с количеством, доступные в форме складских операций. Корректировка (adjustment) — отдельный тип с целевым остатком. */
export type OperationType = Extract<MovementType, 'receipt' | 'writeoff' | 'transfer' | 'reservation' | 'reservation_release'>

export type OpResult = { ok: true; state: InventoryState; movement: StockMovement } | { ok: false; error: string }

export interface OpContext {
  now: string
  id: string
  actor: string
  knownProductIds: ReadonlySet<string>
}

/** Количество: только целое число от 1. Строки вида «2.5», «-3», «1e2», «» отклоняются. */
export function parseQuantity(raw: string | number): { ok: true; value: number } | { ok: false; error: string } {
  const s = String(raw).trim()
  if (!/^\d+$/.test(s)) return { ok: false, error: 'Введите целое положительное число' }
  const n = Number(s)
  if (n < 1) return { ok: false, error: 'Количество должно быть не меньше 1' }
  if (n > MAX_QUANTITY) return { ok: false, error: `Не более ${MAX_QUANTITY.toLocaleString('ru-RU')}` }
  return { ok: true, value: n }
}

export const levelOf = (stock: StockLevel[], productId: string, locationId: LocationId): StockLevel =>
  stock.find((s) => s.productId === productId && s.locationId === locationId) ?? { productId, locationId, onHand: 0, reserved: 0 }

export const totalAvailableOf = (stock: StockLevel[], productId: string): number =>
  stock.filter((s) => s.productId === productId).reduce((n, s) => n + availableOf(s), 0)

const LOC_NAME: Record<LocationId, string> = { store: 'Магазин', warehouse: 'Склад' }

function withLevel(stock: StockLevel[], next: StockLevel): StockLevel[] {
  const exists = stock.some((s) => s.productId === next.productId && s.locationId === next.locationId)
  return exists ? stock.map((s) => (s.productId === next.productId && s.locationId === next.locationId ? next : s)) : [...stock, next]
}

/** Проверка инварианта: остатки неотрицательны, резерв не больше физического остатка. */
export const isValidLevel = (l: StockLevel) =>
  Number.isInteger(l.onHand) && Number.isInteger(l.reserved) && l.onHand >= 0 && l.reserved >= 0 && l.reserved <= l.onHand

/** Целевой остаток для корректировки: целое число от 0. */
export function parseStockLevel(raw: string | number): { ok: true; value: number } | { ok: false; error: string } {
  const s = String(raw).trim()
  if (!/^\d+$/.test(s)) return { ok: false, error: 'Остаток — целое число от 0' }
  const n = Number(s)
  if (n > MAX_QUANTITY) return { ok: false, error: `Не более ${MAX_QUANTITY.toLocaleString('ru-RU')}` }
  return { ok: true, value: n }
}

function applyAdjustment(state: InventoryState, op: Extract<Operation, { type: 'adjustment' }>, ctx: OpContext): OpResult {
  const target = parseStockLevel(op.onHand)
  if (!target.ok) return { ok: false, error: target.error }
  if (!op.reason?.trim()) return { ok: false, error: 'Укажите причину корректировки' }
  const cur = levelOf(state.stock, op.productId, op.locationId)
  if (target.value === cur.onHand) return { ok: false, error: 'Остаток не изменился' }
  if (target.value < cur.reserved) return { ok: false, error: `Нельзя установить остаток меньше резерва: в резерве ${cur.reserved}` }
  const delta = target.value - cur.onHand
  const movement: StockMovement = {
    id: ctx.id, productId: op.productId, type: 'adjustment', quantity: Math.abs(delta), createdAt: ctx.now, actor: ctx.actor,
    ...(delta > 0 ? { toLocationId: op.locationId } : { fromLocationId: op.locationId }),
    reason: op.reason.trim(), comment: op.comment?.trim() || undefined, before: cur.onHand, after: target.value,
  }
  const stock = withLevel(state.stock, { ...cur, onHand: target.value })
  if (!stock.filter((s) => s.productId === op.productId).every(isValidLevel)) return { ok: false, error: 'Операция нарушает инвариант остатков' }
  return { ok: true, state: { ...state, stock, movements: [movement, ...state.movements].slice(0, MAX_HISTORY) }, movement }
}

export function applyOperation(state: InventoryState, op: Operation, ctx: OpContext): OpResult {
  if (!ctx.knownProductIds.has(op.productId)) return { ok: false, error: 'Товар не найден' }
  if (op.type === 'adjustment') return applyAdjustment(state, op, ctx)
  const q = parseQuantity(op.quantity)
  if (!q.ok) return { ok: false, error: q.error }
  const qty = q.value
  const comment = op.comment?.trim() || undefined
  const base = { id: ctx.id, productId: op.productId, quantity: qty, createdAt: ctx.now, actor: ctx.actor, comment }
  let stock = state.stock
  let movement: StockMovement

  switch (op.type) {
    case 'receipt': {
      const cur = levelOf(stock, op.productId, op.locationId)
      stock = withLevel(stock, { ...cur, onHand: cur.onHand + qty })
      movement = { ...base, type: 'receipt', toLocationId: op.locationId }
      break
    }
    case 'writeoff': {
      if (!op.reason?.trim()) return { ok: false, error: 'Укажите причину списания' }
      const cur = levelOf(stock, op.productId, op.locationId)
      const avail = availableOf(cur)
      if (qty > avail) return { ok: false, error: `Недостаточно доступного количества: на месте «${LOC_NAME[op.locationId]}» доступно ${avail}` }
      stock = withLevel(stock, { ...cur, onHand: cur.onHand - qty })
      movement = { ...base, type: 'writeoff', fromLocationId: op.locationId, reason: op.reason.trim() }
      break
    }
    case 'transfer': {
      if (op.from === op.to) return { ok: false, error: 'Место отправления и назначения должны различаться' }
      const from = levelOf(stock, op.productId, op.from)
      const avail = availableOf(from)
      if (qty > avail) return { ok: false, error: `Недостаточно доступного количества: на месте «${LOC_NAME[op.from]}» доступно ${avail}` }
      const to = levelOf(stock, op.productId, op.to)
      stock = withLevel(withLevel(stock, { ...from, onHand: from.onHand - qty }), { ...to, onHand: to.onHand + qty })
      movement = { ...base, type: 'transfer', fromLocationId: op.from, toLocationId: op.to }
      break
    }
    case 'reservation': {
      const cur = levelOf(stock, op.productId, op.locationId)
      const avail = availableOf(cur)
      if (qty > avail) return { ok: false, error: `Нельзя зарезервировать больше доступного: доступно ${avail}` }
      stock = withLevel(stock, { ...cur, reserved: cur.reserved + qty })
      movement = { ...base, type: 'reservation', fromLocationId: op.locationId }
      break
    }
    case 'reservation_release': {
      const cur = levelOf(stock, op.productId, op.locationId)
      if (qty > cur.reserved) return { ok: false, error: `Нельзя снять больше, чем в резерве: в резерве ${cur.reserved}` }
      stock = withLevel(stock, { ...cur, reserved: cur.reserved - qty })
      movement = { ...base, type: 'reservation_release', fromLocationId: op.locationId }
      break
    }
  }

  if (!stock.filter((s) => s.productId === op.productId).every(isValidLevel)) return { ok: false, error: 'Операция нарушает инвариант остатков' }
  return { ok: true, state: { ...state, stock, movements: [movement, ...state.movements].slice(0, MAX_HISTORY) }, movement }
}

export function validateProductEdit(
  edit: ProductEdit, productId: string, articles: { id: string; article: string }[],
): { ok: true; edit: ProductEdit } | { ok: false; error: string } {
  const out: ProductEdit = {}
  if (edit.name !== undefined) { const v = edit.name.trim(); if (v.length < 2 || v.length > 160) return { ok: false, error: 'Название: от 2 до 160 символов' }; out.name = v }
  if (edit.brand !== undefined) { const v = edit.brand.trim(); if (v.length < 1 || v.length > 60) return { ok: false, error: 'Бренд: от 1 до 60 символов' }; out.brand = v }
  if (edit.article !== undefined) {
    const v = edit.article.trim().toUpperCase()
    if (!/^[A-Z0-9][A-Z0-9\-./]{1,39}$/.test(v)) return { ok: false, error: 'Артикул: латиница, цифры, дефис (2–40 символов)' }
    if (articles.some((a) => a.id !== productId && a.article === v)) return { ok: false, error: 'Такой артикул уже есть у другого товара' }
    out.article = v
  }
  if (edit.price !== undefined) {
    if (!Number.isInteger(edit.price) || edit.price < 0 || edit.price > 10_000_000) return { ok: false, error: 'Цена: целое число от 0 до 10 000 000' }
    out.price = edit.price
  }
  if (edit.description !== undefined) { if (edit.description.length > 1000) return { ok: false, error: 'Описание: не более 1000 символов' }; out.description = edit.description.trim() }
  return { ok: true, edit: out }
}

export type BatchResult =
  | { ok: true; state: InventoryState; movements: StockMovement[] }
  | { ok: false; error: string; index: number }

/**
 * Пакет операций «всё или ничего»: операции применяются по очереди к копии состояния;
 * если любая не проходит проверку, исходное состояние не меняется и возвращается номер операции с ошибкой.
 * В истории пакет занимает подряд идущие записи (последняя операция — первой, как и при одиночных операциях).
 */
export function applyBatch(
  state: InventoryState, ops: Operation[], ctx: Omit<OpContext, 'id'> & { makeId: (index: number) => string },
): BatchResult {
  if (ops.length > MAX_HISTORY) return { ok: false, error: `Слишком много операций в пакете: не более ${MAX_HISTORY}`, index: MAX_HISTORY }
  let cur = state
  const movements: StockMovement[] = []
  for (let i = 0; i < ops.length; i++) {
    const r = applyOperation(cur, ops[i], { now: ctx.now, actor: ctx.actor, knownProductIds: ctx.knownProductIds, id: ctx.makeId(i) })
    if (!r.ok) return { ok: false, error: r.error, index: i }
    cur = r.state
    movements.push(r.movement)
  }
  return { ok: true, state: cur, movements }
}
