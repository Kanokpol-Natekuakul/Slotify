import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, ORIGIN, PASSWORD, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

const post = (url: string, payload: object, headers: Record<string, string> = { origin: ORIGIN }) =>
  t.app.inject({ method: 'POST', url, headers, payload })

describe('change password', () => {
  it('keeps this device signed in and signs every other one out', async () => {
    await t.createUser()
    const here = await t.signIn('member@slotify.test')
    const there = await t.signIn('member@slotify.test')
    const tokens = (await post('/api/token', { email: 'member@slotify.test', password: PASSWORD })).json()

    expect((await post('/api/auth/password', { currentPassword: PASSWORD, newPassword: 'a-brand-new-password' }, here)).statusCode).toBe(204)

    expect((await t.app.inject({ url: '/api/auth/me', headers: here })).statusCode).toBe(200)
    expect((await t.app.inject({ url: '/api/auth/me', headers: there })).statusCode).toBe(401)
    expect((await post('/api/token/refresh', { refreshToken: tokens.refreshToken })).statusCode).toBe(401)
    expect((await post('/api/auth/login', { email: 'member@slotify.test', password: 'a-brand-new-password' })).statusCode).toBe(200)
  })

  it('refuses a wrong current password', async () => {
    await t.createUser()
    const headers = await t.signIn('member@slotify.test')
    const res = await post('/api/auth/password', { currentPassword: 'not-it-at-all', newPassword: 'a-brand-new-password' }, headers)
    expect(res.statusCode).toBe(401)
  })
})

describe('sign up limit', () => {
  it('stops after 20 new accounts in an hour', async () => {
    const register = (i: number) => post('/api/auth/register', { email: `user${i}@example.test`, name: 'u', password: PASSWORD })
    for (let i = 0; i < 20; i++) expect((await register(i)).statusCode).toBe(201)
    expect((await register(20)).json().error.code).toBe('TOO_MANY_SIGNUPS')
  })
})
