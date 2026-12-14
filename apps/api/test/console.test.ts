import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

async function paidBooking() {
  await t.createUser()
  const room = await t.createResource()
  const headers = await t.signIn('member@slotify.test')
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/bookings',
    headers,
    payload: { resourceId: room.id, startsAt: '2027-01-11T13:00:00+07:00', endsAt: '2027-01-11T14:00:00+07:00' },
  })
  await t.app.inject({ method: 'POST', url: `/api/mock-gateway/${res.json().id}/pay`, headers })
}

describe('shop console data', () => {
  it('shows staff who made each booking', async () => {
    await paidBooking()
    await t.createUser('staff')
    const res = await t.app.inject({ url: '/api/staff/bookings?date=2027-01-11', headers: await t.signIn('staff@slotify.test') })
    expect(res.json()[0].customer).toEqual({ name: 'member', email: 'member@slotify.test' })
  })

  it('lists invoices with their money movements for an admin', async () => {
    await paidBooking()
    await t.createUser('admin')
    const res = await t.app.inject({ url: '/api/admin/invoices', headers: await t.signIn('admin@slotify.test') })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject([{ status: 'PAID', total: 30000, transactions: [{ type: 'CHARGE', amount: 30000, payload: { type: 'charge.succeeded' } }] }])
  })
})
