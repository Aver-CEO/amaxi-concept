import { STOCK } from '../data/products'
import type { InventoryState } from '@amaxi/domain'

/** Начальное состояние берётся из тех же тестовых данных, что и публичный каталог. */
export function createSeedState(): InventoryState {
  return {
    schemaVersion: 1,
    stock: STOCK.map((s) => ({ ...s })),
    movements: [],
    productEdits: {},
  }
}
