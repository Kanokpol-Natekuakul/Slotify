import type { TokenPair } from '@slotify/shared'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createClient } from '../../cli/src/client'
import { createTestApp, PASSWORD, type TestApp } from './helpers'

let t: TestApp
let url: string
const NOW = new Date('2027-01-10T02:00:00Z')

beforeAll(async () => {
  t = await createTestApp()
  url = await t.app.listen({ port: 0, host: '127.0.0.1' })
})
beforeEach(async () => {
  t.time.now = NOW
  await t.reset()
  await t.createUser()
})
afterAll(() => t.close())

const post = (path: string, payload: object) => t.app.inject({ method: 'POST', url: path, payload })
const login = async () => (await post('/api/token', { email: 'member@slotify.test', password: PASSWORD })).json() as TokenPair
const refresh = (refreshToken: string) => post('/api/token/refresh', { refreshToken })
const me = (accessToken: string) => t.app.inject({ url: '/api/auth/me', headers: { authorization: `Bearer ${accessToken}` } })
const later = (minutes: number) => {
  t.time.now = new Date(NOW.getTime() + minutes * 60_000)
}

describe('JWT auth', () => {
  it('accepts an access token and expires it after 15 minutes', async () => {
    const { accessToken } = await login()
    expect((await me(accessToken)).json()).toMatchObject({ email: 'member@slotify.test' })
    later(16)
    expect((await me(accessToken)).statusCode).toBe(401)
  })

  it('rejects a tampered token and keeps members out of admin routes', async () => {
    const { accessToken } = await login()
    expect((await me(`${accessToken.slice(0, -4)}AAAA`)).statusCode).toBe(401)
    const res = await t.app.inject({ url: '/api/admin/resources', headers: { authorization: `Bearer ${accessToken}` } })
    expect(res.statusCode).toBe(403)
  })

  it('rotates refresh tokens and revokes the family when one is reused', async () => {
    const first = await login()
    const second = (await refresh(first.refreshToken)).json() as TokenPair
    expect(second.refreshToken).not.toBe(first.refreshToken)
    expect((await refresh(first.refreshToken)).statusCode).toBe(401)
    expect((await refresh(second.refreshToken)).statusCode).toBe(401)
  })

  it('lets only one of two concurrent refreshes through', async () => {
    const { refreshToken } = await login()
    const results = await Promise.all([refresh(refreshToken), refresh(refreshToken)])
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 401])
  })

  it('cannot refresh after revoke', async () => {
    const { refreshToken } = await login()
    await post('/api/token/revoke', { refreshToken })
    expect((await refresh(refreshToken)).statusCode).toBe(401)
  })
})

describe('CLI client', () => {
  it('books a room and refreshes an expired access token by itself', async () => {
    const room = await t.createResource()
    let saved: TokenPair | undefined
    const client = createClient(url, {
      load: async () => saved,
      save: async (tokens) => void (saved = tokens),
    })
    await client.login('member@slotify.test', PASSWORD)
    const old = saved!.refreshToken
    later(20)
    const made = await client.request('/api/bookings', {
      resourceId: room.id,
      startsAt: '2027-01-11T13:00:00+07:00',
      endsAt: '2027-01-11T14:00:00+07:00',
    })
    expect(made).toMatchObject({ status: 'PENDING' })
    expect(saved!.refreshToken).not.toBe(old)
    await client.logout()
    expect(saved).toBeUndefined()
  })
})
