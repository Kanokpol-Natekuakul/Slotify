import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

async function booked() {
  await t.createUser()
  const room = await t.createResource({ type: 'MEETING' })
  const headers = await t.signIn('member@slotify.test')
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/bookings',
    headers,
    payload: { resourceId: room.id, startsAt: '2027-01-11T13:00:00+07:00', endsAt: '2027-01-11T14:00:00+07:00' },
  })
  return { id: res.json().id as string, headers }
}

describe('booking history', () => {
  it('lists the changes for the owner without user ids', async () => {
    const { id, headers } = await booked()
    await t.app.inject({ method: 'POST', url: `/api/bookings/${id}/cancel`, headers })
    const res = await t.app.inject({ url: `/api/bookings/${id}/history`, headers })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual([
      { fromStatus: null, toStatus: 'PENDING', reason: 'created', by: 'you', at: t.time.now.toISOString() },
      { fromStatus: 'PENDING', toStatus: 'CANCELLED', reason: 'cancelled by owner', by: 'you', at: t.time.now.toISOString() },
    ])
  })

  it('looks missing to another member', async () => {
    const { id } = await booked()
    await t.createUser('member', 'other@slotify.test')
    const res = await t.app.inject({ url: `/api/bookings/${id}/history`, headers: await t.signIn('other@slotify.test') })
    expect(res.statusCode).toBe(404)
  })

  it('includes the resource type in the room list', async () => {
    const { headers } = await booked()
    expect((await t.app.inject({ url: '/api/resources', headers })).json()[0].type).toBe('MEETING')
  })
})
