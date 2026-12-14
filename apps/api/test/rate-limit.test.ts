import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createRedisLimiter } from '../src/auth/rate-limit'
import { createTestApp, ORIGIN, PASSWORD, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

const login = (password = 'wrong-password', email = 'member@slotify.test', url = '/api/auth/login', headers: Record<string, string> = {}) =>
  t.app.inject({ method: 'POST', url, headers: { origin: ORIGIN, ...headers }, payload: { email, password } })

const failTimes = async (count: number) => {
  for (let i = 0; i < count; i++) expect((await login()).statusCode).toBe(401)
}

describe('login rate limit', () => {
  it('blocks the account after 10 wrong passwords, even with the right one', async () => {
    await t.createUser()
    await failTimes(10)
    const res = await login(PASSWORD)
    expect(res.statusCode).toBe(429)
    expect(res.json().error.code).toBe('TOO_MANY_ATTEMPTS')
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0)
  })

  it('counts concurrent guesses, so a burst cannot slip past', async () => {
    await t.createUser()
    const results = await Promise.all(Array.from({ length: 30 }, () => login()))
    expect(results.filter((r) => r.statusCode === 401)).toHaveLength(10)
    expect(results.filter((r) => r.statusCode === 429)).toHaveLength(20)
  })

  it('shares one counter across the web and token logins and ignores spoofed IPs and letter case', async () => {
    await t.createUser()
    await failTimes(5)
    for (let i = 0; i < 5; i++) await login('wrong-password', 'MEMBER@slotify.test', '/api/token', { 'x-forwarded-for': `10.0.0.${i}` })
    expect((await login(PASSWORD, 'member@slotify.test', '/api/token', { 'x-forwarded-for': '10.9.9.9' })).statusCode).toBe(429)
  })

  it('starts over after a successful login', async () => {
    await t.createUser()
    await failTimes(9)
    expect((await login(PASSWORD)).statusCode).toBe(200)
    await failTimes(10)
  })

  it('refuses to check passwords while the counter is unavailable', async () => {
    await t.createUser()
    const working = t.deps.loginLimiter.hit
    t.deps.loginLimiter.hit = async () => {
      throw new Error('redis down')
    }
    const res = await login(PASSWORD)
    t.deps.loginLimiter.hit = working
    expect(res.statusCode).toBe(503)
    expect(res.cookies).toEqual([])
  })

  it('does not reveal whether an account exists, and keeps accounts separate', async () => {
    await t.createUser()
    for (let i = 0; i < 10; i++) await login('wrong-password', 'nobody@slotify.test')
    expect((await login('wrong-password', 'nobody@slotify.test')).statusCode).toBe(429)
    expect((await login(PASSWORD)).statusCode).toBe(200)
  })
})

describe('redis limiter', () => {
  it('opens again when the window ends', async () => {
    const limiter = createRedisLimiter(t.deps.config.REDIS_URL, { max: 1, windowSeconds: 1 })
    await limiter.reset('window')
    expect(await limiter.hit('window')).toEqual({ allowed: true })
    expect(await limiter.hit('window')).toMatchObject({ allowed: false, retryAfterSeconds: 1 })
    await new Promise((resolve) => setTimeout(resolve, 1100))
    expect(await limiter.hit('window')).toEqual({ allowed: true })
    await limiter.close()
  })

  it('refuses logins quickly when redis is unreachable', async () => {
    const limiter = createRedisLimiter('redis://127.0.0.1:1', { max: 1, windowSeconds: 1 })
    await expect(limiter.hit('x')).rejects.toThrow()
    await limiter.close()
  }, 5000)
})
