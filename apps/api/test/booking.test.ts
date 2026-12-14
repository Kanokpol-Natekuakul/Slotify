import { eq } from 'drizzle-orm'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { bookingAuditLogs, resources } from '../src/db/schema'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
let headers: Record<string, string>
let resourceId: string

beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(async () => {
  await t.reset()
  await t.createUser()
  resourceId = (await t.createResource({ bufferMinutes: 30 })).id
  headers = await t.signIn('member@slotify.test')
})
afterAll(() => t.close())

/** เวลาไทยของวันที่ 11 ม.ค. 2027 */
const at = (time: string) => `2027-01-11T${time}:00+07:00`
const book = (from: string, to: string) =>
  t.app.inject({ method: 'POST', url: '/api/bookings', headers, payload: { resourceId, startsAt: at(from), endsAt: at(to) } })

describe('booking', () => {
  it('creates a pending booking with a price snapshot', async () => {
    const res = await book('13:00', '14:30')
    expect(res.statusCode).toBe(201)
    expect(res.json()).toMatchObject({ status: 'PENDING', invoice: { total: 45000, status: 'UNPAID' } })
    await t.db.update(resources).set({ baseHourlyRate: 1 }).where(eq(resources.id, resourceId))
    const again = await t.app.inject({ url: `/api/bookings/${res.json().id}`, headers })
    expect(again.json().invoice.total).toBe(45000)
    expect(await t.db.select().from(bookingAuditLogs)).toHaveLength(1)
  })

  it('lets exactly one of 10 concurrent requests win', async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => book('13:00', '14:00')))
    const codes = results.map((r) => r.statusCode).sort()
    expect(codes).toEqual([201, ...Array<number>(9).fill(409)])
    expect(results.find((r) => r.statusCode === 409)!.json().error.code).toBe('SLOT_TAKEN')
  })

  it('keeps the buffer after a booking and allows the slot right after it', async () => {
    expect((await book('13:00', '14:00')).statusCode).toBe(201)
    expect((await book('14:00', '15:00')).statusCode).toBe(409)
    expect((await book('14:30', '15:30')).statusCode).toBe(201)
    // buffer ของรายการใหม่ก็ห้ามชนรายการเดิม
    expect((await book('12:00', '13:00')).statusCode).toBe(409)
    expect((await book('11:30', '12:30')).statusCode).toBe(201)
  })

  it('frees a slot whose payment window passed', async () => {
    const first = await book('13:00', '14:00')
    const before = t.time.now
    t.time.now = new Date(before.getTime() + 16 * 60_000)
    const second = await book('13:00', '14:00')
    const old = await t.app.inject({ url: `/api/bookings/${first.json().id}`, headers })
    t.time.now = before
    expect(second.statusCode).toBe(201)
    expect(old.json()).toMatchObject({ status: 'EXPIRED', invoice: { status: 'VOID' } })
  })

  it.each([
    ['before opening', '09:00', '10:00'],
    ['after closing', '21:30', '22:30'],
    ['off the 30 minute grid', '13:15', '14:00'],
    ['backwards', '14:00', '13:00'],
  ])('rejects a booking %s', async (_name, from, to) => {
    expect((await book(from, to)).statusCode).toBe(400)
  })

  it('hides another member’s booking', async () => {
    const id = (await book('13:00', '14:00')).json().id
    await t.createUser('member', 'other@slotify.test')
    const other = await t.signIn('other@slotify.test')
    expect((await t.app.inject({ url: `/api/bookings/${id}`, headers: other })).statusCode).toBe(404)
    expect((await t.app.inject({ url: '/api/bookings', headers: other })).json()).toEqual([])
  })
})
