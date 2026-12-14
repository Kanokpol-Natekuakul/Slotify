import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireUser } from '../auth/guard'
import { bookings, invoices } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { signPayload, verifySignature } from './signature'
import { chargeSucceeded, handleCharge, type ChargeSucceeded } from './webhook'

const SIGNATURE_HEADER = 'x-payment-signature'

export async function registerPaymentRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db, clock, config, payments } = deps

  async function payableBooking(userId: string, params: unknown) {
    const { id } = z.object({ id: z.uuid() }).parse(params)
    const [row] = await db
      .select({ booking: bookings, total: invoices.total })
      .from(bookings)
      .innerJoin(invoices, eq(invoices.bookingId, bookings.id))
      .where(eq(bookings.id, id))
    if (!row || row.booking.userId !== userId) throw new AppError(404, 'NOT_FOUND', 'Booking not found')
    if (row.booking.status !== 'PENDING' || row.booking.dueAt <= clock()) {
      throw new AppError(409, 'NOT_PAYABLE', 'This booking can no longer be paid')
    }
    return row
  }

  app.post('/api/bookings/:id/checkout', async (request) => {
    const user = await requireUser(deps, request)
    const { booking, total } = await payableBooking(user.id, request.params)
    return payments.createCheckout({ bookingId: booking.id, amount: total, idempotencyKey: `checkout-${booking.id}` })
  })

  // plugin แยก เพื่อให้ route นี้ได้ body ดิบโดยไม่กระทบ route อื่น
  await app.register(async (hooks) => {
    hooks.removeAllContentTypeParsers()
    hooks.addContentTypeParser('application/json', { parseAs: 'string' }, (_request, body, done) => done(null, body))

    hooks.post('/api/webhooks/payments', async (request) => {
      const body = request.body as string
      const header = String(request.headers[SIGNATURE_HEADER] ?? '')
      if (!verifySignature(config.PAYMENT_WEBHOOK_SECRET, body, header, clock())) {
        throw new AppError(401, 'BAD_SIGNATURE', 'Signature check failed')
      }
      let json: unknown
      try {
        json = JSON.parse(body)
      } catch {
        throw new AppError(400, 'BAD_REQUEST', 'Body is not JSON')
      }
      return { result: await handleCharge(deps, chargeSucceeded.parse(json)) }
    })
  })

  if (config.PAYMENT_PROVIDER === 'mock') {
    // ทำตัวเป็น gateway: สร้าง event เซ็นชื่อ แล้วยิงเข้า webhook ตามทางจริง
    app.post('/api/mock-gateway/:id/pay', async (request) => {
      const user = await requireUser(deps, request)
      const { booking, total } = await payableBooking(user.id, request.params)
      const event: ChargeSucceeded = {
        id: `evt_${randomUUID()}`,
        type: 'charge.succeeded',
        data: { transactionId: `ch_${randomUUID()}`, bookingId: booking.id, amount: total },
      }
      const body = JSON.stringify(event)
      const res = await app.inject({
        method: 'POST',
        url: '/api/webhooks/payments',
        headers: { 'content-type': 'application/json', [SIGNATURE_HEADER]: signPayload(config.PAYMENT_WEBHOOK_SECRET, body, clock()) },
        payload: body,
      })
      return res.json() as unknown
    })
  }
}
