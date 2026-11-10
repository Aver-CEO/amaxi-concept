import { describe, expect, it } from 'vitest'
import {
  MAX_HISTORY_PER_REQUEST, MAX_REQUESTS, ORDERS_KEY, addNote, addRequest, changeStatus, createRequestRepository, emptyRequests,
  maskVin, pseudonymizeName, sanitizeRequests, scrubText, type DemoOrderLine, type NewRequestInput,
} from './requestRepository'

const NOW = '2026-11-10T10:00:00.000Z'
const ctx = { now: '2026-11-10T11:00:00.000Z', actor: 'демо-сотрудник' }
const line = (over: Partial<DemoOrderLine> = {}): DemoOrderLine =>
  ({ productId: 't1015', name: 'Фильтр салона угольный', brand: 'ТЕСТ', article: 'TST-1', price: 990, qty: 2, ...over })
const order = (key: string, lines = [line()]): NewRequestInput => ({ kind: 'order', requestKey: key, fulfillment: 'pickup', lines, now: NOW })
const service = (key: string, over: Partial<NewRequestInput> = {}): NewRequestInput =>
  ({ kind: 'service', requestKey: key, service: 'Техническое обслуживание', car: 'Демо-авто, 2015', preferredDate: '2026-11-12', preferredTime: '10:30', now: NOW, ...over } as NewRequestInput)

function memoryStorage() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m }
}

describe('единый слой демо-заявок', () => {
  it('заявка из корзины: номер, статус «Новая», пересчитанная сумма, запись в истории', () => {
    const { state, request, created } = addRequest(emptyRequests(), order('key-00000001', [line(), line({ productId: 't1002', price: 1500, qty: 3 })]))
    expect(created).toBe(true)
    expect(request.number).toBe('ДЕМО-0001')
    expect(request.status).toBe('new')
    expect(request.kind === 'order' && request.total).toBe(990 * 2 + 1500 * 3)
    expect(request.history).toEqual([{ at: NOW, actor: 'сайт', type: 'created' }])
    expect(state.requests).toHaveLength(1)
  })

  it('общая нумерация для всех типов и защита от повторной отправки', () => {
    const a = addRequest(emptyRequests(), order('key-00000001'))
    const b = addRequest(a.state, order('key-00000001'))
    expect(b.created).toBe(false)
    expect(b.state).toBe(a.state)
    const c = addRequest(b.state, service('key-00000002'))
    const d = addRequest(c.state, { kind: 'parts', requestKey: 'key-00000003', query: 'Колодки', now: NOW })
    expect(d.state.requests.map((r) => `${r.number}:${r.kind}`)).toEqual(['ДЕМО-0003:parts', 'ДЕМО-0002:service', 'ДЕМО-0001:order'])
  })

  it('запись в автосервис хранит желаемые дату и время только в корректном формате', () => {
    const ok = addRequest(emptyRequests(), service('k-1')).request
    expect(ok.kind === 'service' && [ok.preferredDate, ok.preferredTime]).toEqual(['2026-11-12', '10:30'])
    const bad = addRequest(emptyRequests(), service('k-2', { preferredDate: '12.11.2026', preferredTime: '25:00' } as never)).request
    expect(bad.kind === 'service' && [bad.preferredDate, bad.preferredTime]).toEqual([undefined, undefined])
    expect(() => addRequest(emptyRequests(), service('k-3', { car: '  ' } as never))).toThrow()
  })

  it('не сохраняет телефон, адрес и e-mail; имя обезличивается, VIN маскируется', () => {
    const { state } = addRequest(emptyRequests(), {
      ...service('key-00000001'), clientName: 'Иван Петров', vin: 'XTA21099071234567',
      comment: 'Перезвоните +7 (912) 345-67-89 или 89123456789, почта ivan@mail.ru, VIN XTA21099071234567',
      phone: '+79001234567', address: 'ул. Ленина, 5',
    } as never)
    const json = JSON.stringify(state)
    expect(json).not.toMatch(/Иван|Петров|912|9123456789|ivan@|Ленина|79001234567|1234567|phone|address/)
    const r = state.requests[0]
    expect(r.clientName).toBe('И.')
    expect(r.kind === 'service' && r.vin).toBe('XTA21099071******')
    expect(r.comment).toContain('[телефон скрыт]')
    expect(r.comment).toContain('[e-mail скрыт]')
  })

  it('тестовое имя сохраняется как есть, артикулы и годы в тексте не скрываются', () => {
    expect(pseudonymizeName('Тест Тестов')).toBe('Тест Тестов')
    expect(pseudonymizeName('  ')).toBeUndefined()
    expect(scrubText('Bosch 0 986 452 041, 2015 год, 90915-YZZD2', 200)).toBe('Bosch 0 986 452 041, 2015 год, 90915-YZZD2')
    expect(maskVin('xta 2109 9071 2345 67')).toBe('XTA21099071******')
    expect(maskVin('короткий')).toBeUndefined()
  })

  it('смена статуса пишет историю «было → стало» и не меняет остальное', () => {
    const s0 = addRequest(emptyRequests(), order('key-00000001')).state
    const r1 = changeStatus(s0, 'ДЕМО-0001', 'in_progress', ctx)
    expect(r1.ok).toBe(true)
    if (!r1.ok) return
    expect(r1.request.status).toBe('in_progress')
    expect(r1.request.history.at(-1)).toEqual({ at: ctx.now, actor: ctx.actor, type: 'status', from: 'new', to: 'in_progress' })
    expect(r1.request.kind === 'order' && r1.request.lines).toEqual(s0.requests[0].kind === 'order' && s0.requests[0].lines)
    expect(changeStatus(r1.state, 'ДЕМО-0001', 'in_progress', ctx).ok).toBe(false)
    expect(changeStatus(r1.state, 'ДЕМО-9999', 'done', ctx).ok).toBe(false)
    expect(changeStatus(r1.state, 'ДЕМО-0001', 'paid' as never, ctx).ok).toBe(false)
  })

  it('комментарий сотрудника попадает в историю обезличенным; история ограничена', () => {
    let s = addRequest(emptyRequests(), order('key-00000001')).state
    const n = addNote(s, 'ДЕМО-0001', 'Клиент просил звонить на 8 912 345 67 89', ctx)
    expect(n.ok && n.request.history.at(-1)).toEqual({ at: ctx.now, actor: ctx.actor, type: 'note', text: 'Клиент просил звонить на [телефон скрыт]' })
    expect(addNote(s, 'ДЕМО-0001', '   ', ctx).ok).toBe(false)
    for (let i = 0; i < MAX_HISTORY_PER_REQUEST + 10; i++) {
      const r = changeStatus(s, 'ДЕМО-0001', i % 2 ? 'new' : 'waiting', ctx)
      if (r.ok) s = r.state
    }
    expect(s.requests[0].history).toHaveLength(MAX_HISTORY_PER_REQUEST)
  })

  it('переносит заявки версии 1 (этап 7) без потерь', () => {
    const v1 = {
      schemaVersion: 1, seq: 2,
      orders: [
        { number: 'ДЕМО-0002', requestKey: 'k-2', createdAt: NOW, status: 'demo', fulfillment: 'delivery', lines: [line()], itemsCount: 2, total: 1980 },
        { number: 'ДЕМО-0001', requestKey: 'k-1', createdAt: NOW, status: 'demo', fulfillment: 'pickup', lines: [line({ qty: 1 })], itemsCount: 1, total: 990 },
      ],
    }
    const s = sanitizeRequests(v1)
    expect(s.schemaVersion).toBe(2)
    expect(s.seq).toBe(2)
    expect(s.requests.map((r) => [r.number, r.kind, r.status])).toEqual([['ДЕМО-0002', 'order', 'new'], ['ДЕМО-0001', 'order', 'new']])
    expect(s.requests[0].history).toEqual([{ at: NOW, actor: 'сайт', type: 'created' }])
    expect(sanitizeRequests(JSON.parse(JSON.stringify(s)))).toEqual(s) // после переноса читается без изменений
  })

  it('восстанавливается из повреждённых данных и чужой версии', () => {
    expect(sanitizeRequests('мусор')).toEqual(emptyRequests())
    expect(sanitizeRequests({ schemaVersion: 99, seq: 3, requests: [] })).toEqual(emptyRequests())
    const good = addRequest(emptyRequests(), order('key-00000001')).state
    const base = good.requests[0]
    const s = sanitizeRequests({
      ...good, seq: 0,
      requests: [
        base,
        { ...base }, // дубликат
        { ...base, number: 'ДЕМО-0009', requestKey: 'k2', status: 'paid' }, // фиктивный статус
        { ...base, number: 'ДЕМО-0010', requestKey: 'k3', kind: 'crm' },
        { ...base, number: 'ДЕМО-0011', requestKey: 'k4', total: 1, itemsCount: 999, history: [{ at: NOW, type: 'status', from: 'new', to: 'new' }] },
      ],
    })
    expect(s.requests.map((o) => o.number)).toEqual(['ДЕМО-0001', 'ДЕМО-0011'])
    expect(s.requests[1].kind === 'order' && s.requests[1].total).toBe(1980)
    expect(s.requests[1].history.map((h) => h.type)).toEqual(['created'])
    expect(s.seq).toBe(11)
  })

  it('хранит не больше MAX_REQUESTS заявок', () => {
    let s = emptyRequests()
    for (let i = 0; i < MAX_REQUESTS + 5; i++) s = addRequest(s, order(`key-${String(i).padStart(8, '0')}`)).state
    expect(s.requests).toHaveLength(MAX_REQUESTS)
    expect(s.requests[0].number).toBe(`ДЕМО-0${MAX_REQUESTS + 5}`)
  })

  it('репозиторий читает без записи, сохраняет версию 2 и очищается', () => {
    const mem = memoryStorage()
    const repo = createRequestRepository(() => mem)
    expect(repo.load()).toEqual(emptyRequests())
    expect(mem.m.size).toBe(0)
    const { state } = addRequest(repo.load(), order('key-00000001'))
    repo.save(state)
    expect(JSON.parse(mem.m.get(ORDERS_KEY)!).schemaVersion).toBe(2)
    expect(repo.load()).toEqual(state)
    mem.m.set(ORDERS_KEY, '{битый json')
    expect(repo.load()).toEqual(emptyRequests())
    repo.clear()
    expect(mem.m.has(ORDERS_KEY)).toBe(false)
    expect(() => createRequestRepository(() => null).save(emptyRequests())).toThrow()
  })
})
