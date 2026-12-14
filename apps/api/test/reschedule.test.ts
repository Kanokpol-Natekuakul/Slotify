import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { tick } from '../src/jobs/tick'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => {
  t.time.now = new Date('2027-01-10T02:00:00Z')
  return t.reset()
})
afterAll(() => t.close())

const at = (time: string, day = '2027-01-13') => `${day}T${time}:00+07:00`

async function setup(paid = false) {
  await t.createUser()
  const room = await t.createResource({ bufferMinutes: 30 })
  await t.db.insert((await import('../src/db/schema')).rateRules).values({
    name: 'evening', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], startMinute: 1080, endMinute: 1440, kind: 'MULTIPLIER', value: 150,
  })
  const headers = await t.signIn('member@slotify.test')
  const created = await t.app.inject({ method: 'POST', url: '/api/bookings', headers, payload: { resourceId: room.id, startsAt: at('13:00'), endsAt: at('14:00') } })
  const booking = created.json()
  if (paid) await t.app.inject({ method: 'POST', url: `/api/mock-gateway/${booking.id}/pay`, headers })
  const move = (start: string, end: string, who = headers) =>
    t.app.inject({ method: 'PATCH', url: `/api/bookings/${booking.id}`, headers: who, payload: { startsAt: at(start), endsAt: at(end) } })
  return { room, headers, booking, move }
}

describe('reschedule', () => {
  it('moves into a range that overlaps its own, keeping the payment deadline', async () => {
    const { booking, move } = await setup()
    const res = await move('13:30', '14:30')
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ dueAt: booking.dueAt, startsAt: new Date(at('13:30')).toISOString() })
  })

  it('re-prices an unpaid booking', async () => {
    const { move } = await setup()
    expect((await move('18:00', '19:00')).json().invoice.total).toBe(45000)
  })

  it('moves a paid booking only when the price is the same', async () => {
    const { move, headers, booking } = await setup(true)
    expect((await move('18:00', '19:00')).json().error.code).toBe('PRICE_CHANGED')
    expect((await move('15:00', '16:00')).json()).toMatchObject({ status: 'CONFIRMED', invoice: { status: 'PAID', total: 30000 } })
    const history = (await t.app.inject({ url: `/api/bookings/${booking.id}/history`, headers })).json()
    expect(history.at(-1).reason).toContain('rescheduled from')
  })

  it('refuses to move a paid booking once cancelling would cost money', async () => {
    const { move } = await setup(true)
    t.time.now = new Date(at('09:00'))
    expect((await move('15:00', '16:00')).json().error.code).toBe('RESCHEDULE_TOO_LATE')
  })

  it('refuses a taken time and leaves the booking where it was', async () => {
    const { room, move, headers, booking } = await setup()
    await t.createUser('member', 'other@slotify.test')
    const other = await t.signIn('other@slotify.test')
    await t.app.inject({ method: 'POST', url: '/api/bookings', headers: other, payload: { resourceId: room.id, startsAt: at('16:00'), endsAt: at('17:00') } })

    expect((await move('16:30', '17:30')).json().error.code).toBe('SLOT_TAKEN')
    expect((await move('15:00', '16:00', other)).statusCode).toBe(404)
    const now = (await t.app.inject({ url: `/api/bookings/${booking.id}`, headers })).json()
    expect(now.startsAt).toBe(booking.startsAt)
  })

  it('reminds again for the new time', async () => {
    const { move } = await setup(true)
    t.time.now = new Date(at('12:30'))
    await tick(t.deps)
    t.time.now = new Date('2027-01-10T02:00:00Z')
    await t.db.execute((await import('drizzle-orm')).sql`update bookings set starts_at = ${at('13:00', '2027-01-20')}, ends_at = ${at('14:00', '2027-01-20')}, blocked_until = ${at('14:30', '2027-01-20')}`)
    await move('15:00', '16:00')
    t.time.now = new Date(at('14:30'))
    await tick(t.deps)
    expect(t.sent.filter((s) => s.startsWith('ใกล้ถึงเวลา'))).toHaveLength(2)
  })
})
