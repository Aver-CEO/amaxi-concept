import { describe, expect, it } from 'vitest'
import { ConfigError, loadConfig } from './config'

const url = 'postgres://amaxi:pass@127.0.0.1:5432/amaxi'

describe('конфигурация окружения', () => {
  it('по умолчанию слушает только локальный адрес', () => {
    const c = loadConfig({ DATABASE_URL: url })
    expect(c).toMatchObject({ API_HOST: '127.0.0.1', API_PORT: 3001, NODE_ENV: 'development', DB_POOL_MAX: 10 })
  })
  it('требует DATABASE_URL', () => {
    expect(() => loadConfig({})).toThrow(ConfigError)
    expect(() => loadConfig({})).toThrow(/DATABASE_URL/)
  })
  it('отклоняет не-PostgreSQL адрес и неверный порт', () => {
    expect(() => loadConfig({ DATABASE_URL: 'mysql://x' })).toThrow(/postgres/)
    expect(() => loadConfig({ DATABASE_URL: url, API_PORT: '99999' })).toThrow(ConfigError)
  })
  it('не запускает production с паролем-заглушкой', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgres://amaxi:CHANGE_ME@db/amaxi' })).toThrow(/CHANGE_ME/)
  })
})
