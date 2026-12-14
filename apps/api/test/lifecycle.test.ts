import { bookingStatuses, type BookingStatus } from '@slotify/shared'
import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { transition } from '../src/bookings/state'
import { bookings, paymentTransactions } from '../src/db/schema'
import { drainOutbox } from '../src/jobs/outbox'
import { tick } from '../src/jobs/tick'
import { signPayload } from '../src/payments/signature'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
let member: Record<string, string>
let staff: Record<string, string>
let bookingId: string
const NOW = new Date('2027-01-10T02:00:00Z')
/** การจองเริ่ม 11 ม.ค. 13:00 เวลาไทย */
const START = new Date('2027-01-11T06:00:00Z')

beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(async () => {
  t.time.now = NOW
  await t.reset()
  await t.createUser('member')
  await t.createUser('staff')
  const resource = await t.createResource()
  member = await t.signIn('member@slotify.test')
  staff = await t.signIn('staff@slotify.test')
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/bookings',
    headers: member,
    payload: { resourceId: resource.id, startsAt: '2027-01-11T13:00:00+07:00', endsAt: '2027-01-11T14:00:00+07:00' },
  })
  bookingId = res.json().id
})
afterAll(() => t.close())

const at = (minutesFromStart: number) => {
  t.time.now = new Date(START.getTime() + minutesFromStart * 60_000)
}
const pay = () => t.app.inject({ method: 'POST', url: `/api/mock-gateway/${bookingId}/pay`, headers: member })
const cancel = (headers = member) => t.app.inject({ method: 'POST', url: `/api/bookings/${bookingId}/cancel`, headers })
const act = (action: 'check-in' | 'complete', headers = staff) =>
  t.app.inject({ method: 'POST', url: `/api/staff/bookings/${bookingId}/${action}`, headers })
/** session อายุ 7 วัน จึงยังใช้ได้เมื่อเลื่อนเวลาไปวันที่จอง */
const current = async () => (await t.app.inject({ url: `/api/bookings/${bookingId}`, headers: member })).json()
const refunds = async () => (await t.db.select().from(paymentTransactions)).filter((x) => x.type === 'REFUND')

describe('cancel', () => {
  it('voids an unpaid booking and frees the slot', async () => {
    expect((await cancel()).json()).toMatchObject({ status: 'CANCELLED', invoice: { status: 'VOID', penalty: 0 } })
  })

  it('refunds in full 24 hours or more before the start', async () => {
    await pay()
    at(-24 * 60)
    await cancel()
    await drainOutbox(t.deps)
    expect(await current()).toMatchObject({ invoice: { status: 'REFUNDED', penalty: 0 } })
    expect((await refunds()).map((r) => r.amount)).toEqual([30000])
  })

  it('keeps half when cancelled late', async () => {
    await pay()
    at(-23 * 60)
    await cancel()
    await drainOutbox(t.deps)
    expect(await current()).toMatchObject({ invoice: { status: 'PARTIALLY_REFUNDED', penalty: 15000 } })
    expect((await refunds()).map((r) => r.amount)).toEqual([15000])
  })

  it('charges no penalty when staff cancel', async () => {
    await pay()
    at(-60)
    expect((await cancel(staff)).json().invoice.penalty).toBe(0)
  })

  it('refunds once when cancel is sent twice at once', async () => {
    await pay()
    const results = await Promise.all([cancel(), cancel()])
    expect(results.map((r) => r.statusCode).sort()).toEqual([200, 409])
    await drainOutbox(t.deps)
    expect(await refunds()).toHaveLength(1)
  })

  it('is refused after the start and for another member', async () => {
    await t.createUser('member', 'other@slotify.test')
    expect((await cancel(await t.signIn('other@slotify.test'))).statusCode).toBe(404)
    await pay()
    at(1)
    expect((await cancel()).statusCode).toBe(409)
  })
})

describe('check-in and complete', () => {
  it('lets staff check in from 15 minutes before, then complete', async () => {
    await pay()
    at(-16)
    expect((await act('check-in')).statusCode).toBe(409)
    at(-15)
    expect((await act('check-in', member)).statusCode).toBe(403)
    expect((await act('check-in')).statusCode).toBe(204)
    expect((await act('complete')).statusCode).toBe(204)
    expect((await current()).status).toBe('COMPLETED')
  })

  it('refuses to check in an unpaid booking', async () => {
    at(0)
    expect((await act('check-in')).statusCode).toBe(409)
  })

  it('marks a no-show after 30 minutes and keeps the money', async () => {
    await pay()
    at(30)
    await tick(t.deps)
    expect((await current()).status).toBe('CONFIRMED')
    at(31)
    await tick(t.deps)
    expect(await current()).toMatchObject({ status: 'NO_SHOW', invoice: { status: 'PAID' } })
  })

  it('completes a checked-in booking when its time ends', async () => {
    await pay()
    at(0)
    await act('check-in')
    at(60)
    await tick(t.deps)
    expect((await current()).status).toBe('COMPLETED')
  })
})

describe('notifications', () => {
  it('sends the confirmation and one reminder, without personal data', async () => {
    await pay()
    await tick(t.deps)
    at(-59)
    await tick(t.deps)
    await tick(t.deps)
    expect(t.sent.map((m) => m.split(':')[0])).toEqual(['ยืนยันการจองแล้ว', 'ใกล้ถึงเวลาที่จองแล้ว'])
    expect(t.sent.join()).not.toContain('member')
  })
})

describe('state machine', () => {
  const allowed = new Set([
    'PENDING>CONFIRMED',
    'PENDING>CANCELLED',
    'PENDING>EXPIRED',
    'CONFIRMED>CHECKED_IN',
    'CONFIRMED>CANCELLED',
    'CONFIRMED>NO_SHOW',
    'CHECKED_IN>COMPLETED',
  ])
  const pairs = bookingStatuses.flatMap((from) => bookingStatuses.map((to) => [from, to] as [BookingStatus, BookingStatus]))

  it.each(pairs)('%s to %s', async (from, to) => {
    await t.db.update(bookings).set({ status: from }).where(eq(bookings.id, bookingId))
    const work = t.db.transaction((tx) => transition(tx, { booking: { id: bookingId, status: from }, to, actorId: null, reason: 'test', now: NOW }))
    if (allowed.has(`${from}>${to}`)) await expect(work).resolves.toBeUndefined()
    else await expect(work).rejects.toMatchObject({ code: 'INVALID_TRANSITION' })
  })
})

describe('revenue', () => {
  it('reports charges minus refunds by Bangkok day, for staff only', async () => {
    await pay()
    at(-60)
    await cancel()
    await drainOutbox(t.deps)
    const res = await t.app.inject({ url: '/api/staff/revenue', headers: staff })
    expect(res.json()).toEqual([
      { date: '2027-01-11', charged: 0, refunded: 15000, net: -15000 },
      { date: '2027-01-10', charged: 30000, refunded: 0, net: 30000 },
    ])
    expect((await t.app.inject({ url: '/api/staff/revenue', headers: member })).statusCode).toBe(403)
  })
})

describe('cancel after a rejected charge', () => {
  it('refunds the charge that paid the booking, not the one already refunded', async () => {
    // จ่ายผิดยอดก่อน (ถูกคืน) แล้วจึงจ่ายถูก
    const charge = async (id: string, amount: number) => {
      const body = JSON.stringify({ id: `evt_${id}`, type: 'charge.succeeded', data: { transactionId: id, bookingId, amount } })
      const signature = signPayload(t.deps.config.PAYMENT_WEBHOOK_SECRET, body, t.time.now)
      await t.app.inject({
        method: 'POST',
        url: '/api/webhooks/payments',
        headers: { 'content-type': 'application/json', 'x-payment-signature': signature },
        payload: body,
      })
    }
    await charge('ch_wrong', 100)
    await charge('ch_right', 30000)
    await drainOutbox(t.deps)
    at(-25 * 60)
    await cancel()
    await drainOutbox(t.deps)
    expect((await refunds()).map((r) => r.amount).sort((a, b) => a - b)).toEqual([100, 30000])
    expect((await current()).invoice.status).toBe('REFUNDED')
  })
})
