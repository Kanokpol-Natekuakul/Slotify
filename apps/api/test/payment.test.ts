import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bookingAuditLogs, outboxMessages, paymentTransactions } from '../src/db/schema'
import { drainOutbox } from '../src/jobs/outbox'
import { expireDueBookings, tick } from '../src/jobs/tick'
import { signPayload } from '../src/payments/signature'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
let headers: Record<string, string>
let bookingId: string
const START = new Date('2027-01-10T02:00:00Z')

beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(async () => {
  t.time.now = START
  await t.reset()
  await t.createUser()
  const resource = await t.createResource()
  headers = await t.signIn('member@slotify.test')
  const res = await t.app.inject({
    method: 'POST',
    url: '/api/bookings',
    headers,
    payload: { resourceId: resource.id, startsAt: '2027-01-11T13:00:00+07:00', endsAt: '2027-01-11T14:00:00+07:00' },
  })
  bookingId = res.json().id
})
afterAll(() => t.close())

const later = (minutes: number) => {
  t.time.now = new Date(START.getTime() + minutes * 60_000)
}

function send(overrides: { event?: string; tx?: string; amount?: number; secret?: string; signedAt?: Date } = {}) {
  const body = JSON.stringify({
    id: overrides.event ?? 'evt_1',
    type: 'charge.succeeded',
    data: { transactionId: overrides.tx ?? 'ch_1', bookingId, amount: overrides.amount ?? 30000 },
  })
  const signature = signPayload(overrides.secret ?? t.deps.config.PAYMENT_WEBHOOK_SECRET, body, overrides.signedAt ?? t.time.now)
  return t.app.inject({
    method: 'POST',
    url: '/api/webhooks/payments',
    headers: { 'content-type': 'application/json', 'x-payment-signature': signature },
    payload: body,
  })
}

const current = async () => (await t.app.inject({ url: `/api/bookings/${bookingId}`, headers })).json()
const transactions = () => t.db.select().from(paymentTransactions)

describe('payment webhook', () => {
  it('records money once when the same event arrives 3 times at once', async () => {
    const results = await Promise.all([send(), send(), send()])
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200])
    expect(results.map((r) => r.json().result).sort()).toEqual(['confirmed', 'duplicate', 'duplicate'])
    expect(await transactions()).toHaveLength(1)
    expect(await current()).toMatchObject({ status: 'CONFIRMED', invoice: { status: 'PAID' } })
    expect(await t.db.select().from(bookingAuditLogs).where(eq(bookingAuditLogs.toStatus, 'CONFIRMED'))).toHaveLength(1)
  })

  it('ignores the same charge sent under a new event id', async () => {
    await send()
    expect((await send({ event: 'evt_2' })).json().result).toBe('duplicate')
    expect(await transactions()).toHaveLength(1)
  })

  it.each([
    ['a wrong secret', { secret: 'another-secret-value' }],
    ['an old timestamp', { signedAt: new Date(START.getTime() - 3600_000) }],
  ])('rejects %s', async (_name, overrides) => {
    expect((await send(overrides)).statusCode).toBe(401)
    expect(await transactions()).toHaveLength(0)
  })

  it('refunds a payment that arrives after the booking expired', async () => {
    later(16)
    await expireDueBookings(t.deps)
    expect((await send()).json().result).toBe('refunding')
    expect((await current()).invoice.status).toBe('REFUND_PENDING')
    await drainOutbox(t.deps)
    await drainOutbox(t.deps)
    expect(await current()).toMatchObject({ status: 'EXPIRED', invoice: { status: 'REFUNDED' } })
    expect((await transactions()).map((x) => [x.type, x.amount])).toEqual([
      ['CHARGE', 30000],
      ['REFUND', 30000],
    ])
  })

  it('refunds a second charge and keeps the booking paid', async () => {
    await send()
    await send({ event: 'evt_2', tx: 'ch_2' })
    await drainOutbox(t.deps)
    expect(await current()).toMatchObject({ status: 'CONFIRMED', invoice: { status: 'PAID' } })
    expect((await transactions()).filter((x) => x.type === 'REFUND')).toHaveLength(1)
  })

  it('does not confirm when the amount is wrong', async () => {
    expect((await send({ amount: 1 })).json().result).toBe('refunding')
    await drainOutbox(t.deps)
    // การจองยังรอจ่ายอยู่ บิลจึงยังไม่ถูกแตะ
    expect(await current()).toMatchObject({ status: 'PENDING', invoice: { status: 'UNPAID' } })
    later(16)
    await expireDueBookings(t.deps)
    expect(await current()).toMatchObject({ status: 'EXPIRED', invoice: { status: 'VOID' } })
  })

  it('confirms through the mock gateway', async () => {
    const res = await t.app.inject({ method: 'POST', url: `/api/mock-gateway/${bookingId}/pay`, headers })
    expect(res.json()).toEqual({ result: 'confirmed' })
  })
})

describe('worker', () => {
  it('expires only unpaid bookings that are past due, once', async () => {
    later(14)
    expect(await expireDueBookings(t.deps)).toBe(0)
    later(16)
    expect(await expireDueBookings(t.deps)).toBe(1)
    expect(await expireDueBookings(t.deps)).toBe(0)
    expect(await current()).toMatchObject({ status: 'EXPIRED', invoice: { status: 'VOID' } })
  })

  it('retries a failed refund later without losing it', async () => {
    await send({ amount: 1 })
    const working = t.deps.payments
    t.deps.payments = {
      ...working,
      refund: async () => {
        throw new Error('gateway down')
      },
    }
    await tick(t.deps)
    t.deps.payments = working
    const [failed] = await t.db.select().from(outboxMessages)
    expect(failed).toMatchObject({ attempts: 1, processedAt: null })
    later(5)
    await tick(t.deps)
    expect((await transactions()).filter((x) => x.type === 'REFUND')).toHaveLength(1)
  })
})
