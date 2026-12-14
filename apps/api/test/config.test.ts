import { describe, expect, it } from 'vitest'
import { loadConfig } from '../src/config'

const base = { DATABASE_URL: 'postgres://u:p@db.example.com/slotify' }
const real = {
  ...base,
  COOKIE_SECURE: 'true',
  WEB_ORIGIN: 'https://demo.example.com',
  JWT_SECRET: 'x'.repeat(32),
  PAYMENT_WEBHOOK_SECRET: 'y'.repeat(32),
}

describe('config for a public deploy', () => {
  it('allows dev defaults on a local machine', () => {
    expect(loadConfig(base).RUN_JOBS).toBe(false)
  })

  it.each(['JWT_SECRET', 'PAYMENT_WEBHOOK_SECRET', 'WEB_ORIGIN'])('refuses to start without %s', (name) => {
    expect(() => loadConfig({ ...real, [name]: undefined })).toThrow(name)
    expect(() => loadConfig({ ...real, COOKIE_SECURE: undefined, RENDER: 'true', [name]: undefined })).toThrow(name)
  })

  it('starts when everything is set', () => {
    expect(loadConfig(real).COOKIE_SECURE).toBe(true)
  })
})
