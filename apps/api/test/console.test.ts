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

describe('user management', () => {
  async function asAdmin() {
    const admin = await t.createUser('admin')
    return { admin, headers: await t.signIn('admin@slotify.test') }
  }
  const setRole = (id: string, role: string, headers: Record<string, string>) =>
    t.app.inject({ method: 'PATCH', url: `/api/admin/users/${id}`, headers, payload: { role } })

  it('promotes a member, who gets staff access at once', async () => {
    const { headers } = await asAdmin()
    const member = await t.createUser()
    const memberHeaders = await t.signIn('member@slotify.test')

    expect((await setRole(member.id, 'staff', headers)).statusCode).toBe(204)
    expect((await t.app.inject({ url: '/api/staff/bookings?date=2027-01-11', headers: memberHeaders })).statusCode).toBe(200)
    const list = (await t.app.inject({ url: '/api/admin/users', headers })).json()
    expect(list.map((u: { role: string }) => u.role).sort()).toEqual(['admin', 'staff'])
    expect(JSON.stringify(list)).not.toContain('passwordHash')
  })

  it('never removes the last admin, even when two demote each other at once', async () => {
    const { admin, headers } = await asAdmin()
    expect((await setRole(admin.id, 'member', headers)).json().error.code).toBe('LAST_ADMIN')

    const second = await t.createUser('admin', 'second@slotify.test')
    const secondHeaders = await t.signIn('second@slotify.test')
    await Promise.all([setRole(second.id, 'member', headers), setRole(admin.id, 'member', secondHeaders)])
    const left = await t.deps.pool.query("select count(*)::int as n from users where role = 'admin'")
    expect(left.rows[0].n).toBeGreaterThan(0)
  })
})
