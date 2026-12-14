import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

const room = { name: 'New room', baseHourlyRate: 10000, openMinute: 540, closeMinute: 1080 }

describe('admin access', () => {
  it.each(['member', 'staff'] as const)('refuses a %s on every admin route', async (role) => {
    await t.createUser(role)
    const headers = await t.signIn(`${role}@slotify.test`)
    for (const [method, url] of [
      ['GET', '/api/admin/invoices'],
      ['GET', '/api/admin/users'],
      ['PUT', '/api/admin/resources/00000000-0000-4000-8000-000000000000/photo'],
      ['DELETE', '/api/admin/resources/00000000-0000-4000-8000-000000000000/photo'],
      ['PATCH', '/api/admin/users/00000000-0000-4000-8000-000000000000'],
      ['GET', '/api/admin/resources'],
      ['POST', '/api/admin/resources'],
      ['GET', '/api/admin/rate-rules'],
      ['POST', '/api/admin/rate-rules'],
    ] as const) {
      const res = await t.app.inject({ method, url, headers, payload: method === 'POST' ? room : undefined })
      expect(res.statusCode, `${method} ${url}`).toBe(403)
    }
  })

  it('lets an admin add a room and a rule that change the quote', async () => {
    await t.createUser('admin')
    const headers = await t.signIn('admin@slotify.test')
    const created = await t.app.inject({ method: 'POST', url: '/api/admin/resources', headers, payload: room })
    expect(created.statusCode).toBe(201)
    const resourceId = created.json().id
    await t.app.inject({
      method: 'POST',
      url: '/api/admin/rate-rules',
      headers,
      payload: { resourceId, name: 'double', daysOfWeek: [1], startMinute: 0, endMinute: 1440, kind: 'MULTIPLIER', value: 200 },
    })
    const res = await t.app.inject({
      method: 'POST',
      url: '/api/bookings/quote',
      headers,
      payload: { resourceId, startsAt: '2027-01-11T10:00:00+07:00', endsAt: '2027-01-11T11:00:00+07:00' },
    })
    expect(res.json().total).toBe(20000)
  })
})
