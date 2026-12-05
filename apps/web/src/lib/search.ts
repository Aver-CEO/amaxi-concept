export type QueryKind = 'vin' | 'article' | 'invalid' | 'empty'

export type SearchMode = 'demo' | 'abcp'

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/
const ARTICLE_RE = /^[A-Z0-9][A-Z0-9\-./ ]{2,23}[A-Z0-9]$/

export function normalize(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, ' ')
}

export function classify(raw: string): QueryKind {
  const q = normalize(raw)
  if (!q) return 'empty'
  const compact = q.replace(/\s/g, '')
  if (compact.length === 17) return VIN_RE.test(compact) ? 'vin' : 'invalid'
  return ARTICLE_RE.test(q) ? 'article' : 'invalid'
}

export type SearchOutcome =
  | { status: 'demo'; kind: 'vin' | 'article'; query: string }
  | { status: 'invalid'; message: string }
  | { status: 'not-connected'; message: string }

/**
 * Контракт будущей интеграции с ABCP.
 * ВАЖНО: в этом проекте реализации нет. Реальный адаптер потребует
 * доступ к API/логин от владельца и серверный прокси (ключи нельзя хранить во фронтенде).
 */
export interface PartsSearchProvider {
  search(query: string, kind: 'vin' | 'article'): Promise<unknown>
}

export function runSearch(raw: string, mode: SearchMode): SearchOutcome {
  const kind = classify(raw)
  if (kind === 'empty') return { status: 'invalid', message: 'Введите артикул или VIN.' }
  if (kind === 'invalid')
    return {
      status: 'invalid',
      message:
        'Не похоже на артикул или VIN. VIN: 17 символов без букв I, O, Q; артикул: 4-25 символов (буквы, цифры, дефис).',
    }
  if (mode === 'abcp')
    return {
      status: 'not-connected',
      message:
        'Интеграция с ABCP не подключена. Это режим-заготовка: реальный поиск, цены и наличие появятся только после подключения к системе магазина.',
    }
  return { status: 'demo', kind, query: normalize(raw) }
}
