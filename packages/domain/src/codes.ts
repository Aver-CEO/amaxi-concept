/**
 * Нормализация артикулов и OEM-номеров для поиска и уникальности:
 * верхний регистр, без пробелов, дефисов, точек, слэшей и подчёркиваний.
 * «TST-flt.oil A1» → «TSTFLTOILA1».
 */
export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/Ё/g, 'Е').replace(/[\s\-_./\\]+/g, '')
}
