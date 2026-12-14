import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, ORIGIN, PASSWORD, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

describe('session auth', () => {
  it('lets a guest browse rooms, free times and prices but not book', async () => {
    const room = await t.createResource()
    const day = `/api/resources/${room.id}`
    const slot = { resourceId: room.id, startsAt: '2027-01-11T13:00:00+07:00', endsAt: '2027-01-11T14:00:00+07:00' }
    const headers = { origin: ORIGIN }

    const list = await t.app.inject({ url: '/api/resources' })
    expect(list.json()).toMatchObject([{ name: 'Room A', baseHourlyRate: 30000 }])
    expect((await t.app.inject({ url: `${day}/busy?date=2027-01-11` })).statusCode).toBe(200)
    expect((await t.app.inject({ url: `${day}/prices?date=2027-01-11` })).statusCode).toBe(200)
    expect((await t.app.inject({ method: 'POST', url: '/api/bookings/quote', headers, payload: slot })).json().total).toBe(30000)

    expect((await t.app.inject({ url: '/api/bookings' })).statusCode).toBe(401)
    expect((await t.app.inject({ method: 'POST', url: '/api/bookings', headers, payload: slot })).statusCode).toBe(401)
  })

  it('logs in and shows the member their own bookings', async () => {
    await t.createUser()
    const headers = await t.signIn('member@slotify.test')
    const res = await t.app.inject({ url: '/api/bookings', headers })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual([])
  })

  it('registers a member with an HttpOnly cookie and cannot choose a role', async () => {
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: ORIGIN },
      payload: { email: 'New@Example.test', name: 'New', password: PASSWORD, role: 'admin' },
    })
    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ email: 'new@example.test', role: 'member' })
    expect(res.cookies[0]).toMatchObject({ httpOnly: true, sameSite: 'Lax' })
  })

  it('refuses a duplicate email', async () => {
    await t.createUser()
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      headers: { origin: ORIGIN },
      payload: { email: 'member@slotify.test', name: 'Again', password: PASSWORD },
    })
    expect(res.statusCode).toBe(409)
  })

  it.each(['member@slotify.test', 'nobody@slotify.test'])('refuses a wrong password for %s', async (email) => {
    await t.createUser()
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      headers: { origin: ORIGIN },
      payload: { email, password: 'wrong-password' },
    })
    expect(res.statusCode).toBe(401)
    expect(res.cookies).toEqual([])
  })

  it('rejects the old cookie after logout', async () => {
    await t.createUser()
    const headers = await t.signIn('member@slotify.test')
    await t.app.inject({ method: 'POST', url: '/api/auth/logout', headers })
    const res = await t.app.inject({ url: '/api/auth/me', headers })
    expect(res.statusCode).toBe(401)
  })

  it('expires a session', async () => {
    await t.createUser()
    const headers = await t.signIn('member@slotify.test')
    const before = t.time.now
    t.time.now = new Date(before.getTime() + 8 * 24 * 3600_000)
    const res = await t.app.inject({ url: '/api/auth/me', headers })
    t.time.now = before
    expect(res.statusCode).toBe(401)
  })

  it.each([{ origin: 'https://evil.test' }, { origin: undefined }])('blocks a cross-site write (%o)', async ({ origin }) => {
    await t.createUser()
    const { cookie } = await t.signIn('member@slotify.test')
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/auth/logout',
      headers: origin ? { cookie, origin } : { cookie },
    })
    expect(res.statusCode).toBe(403)
  })
})
