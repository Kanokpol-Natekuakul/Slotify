import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { transition } from '../bookings/state'
import { bookings, invoices, paymentTransactions, webhookEvents } from '../db/schema'
import type { AppDeps } from '../deps'
import { enqueue } from '../jobs/outbox'

export const chargeSucceeded = z.object({
  id: z.string().min(1),
  type: z.literal('charge.succeeded'),
  data: z.object({ transactionId: z.string().min(1), bookingId: z.uuid(), amount: z.number().int().positive() }),
})
export type ChargeSucceeded = z.infer<typeof chargeSucceeded>

export type WebhookResult = 'confirmed' | 'duplicate' | 'refunding' | 'unknown_booking'

export async function handleCharge({ db, clock, payments }: AppDeps, event: ChargeSucceeded): Promise<WebhookResult> {
  const now = clock()
  const { transactionId, bookingId, amount } = event.data

  return db.transaction(async (tx) => {
    // event เดียวกันที่เข้ามาพร้อมกันจะรอกันที่ unique index แล้วตัวหลังไม่ได้แถวคืน
    const fresh = await tx
      .insert(webhookEvents)
      .values({ provider: payments.name, eventId: event.id, createdAt: now })
      .onConflictDoNothing()
      .returning()
    if (fresh.length === 0) return 'duplicate'

    // ลำดับล็อกเดียวกันทุกที่: booking ก่อน invoice
    const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for('update')
    if (!booking) return 'unknown_booking'
    const [invoice] = await tx.select().from(invoices).where(eq(invoices.bookingId, bookingId)).for('update')

    const recorded = await tx
      .insert(paymentTransactions)
      .values({ bookingId, provider: payments.name, externalTxId: transactionId, type: 'CHARGE', amount, rawPayload: event, createdAt: now })
      .onConflictDoNothing()
      .returning()
    if (recorded.length === 0) return 'duplicate'

    if (booking.status === 'PENDING' && amount === invoice!.total) {
      await tx.update(invoices).set({ status: 'PAID' }).where(eq(invoices.id, invoice!.id))
      await transition(tx, { booking, to: 'CONFIRMED', actorId: null, reason: 'payment received', now })
      return 'confirmed'
    }

    // เงินเข้ามาแต่ยืนยันการจองไม่ได้ (หมดอายุ ยกเลิก จ่ายซ้ำ หรือยอดไม่ตรง) ต้องคืน
    // ถ้าการจองยังรอจ่าย บิลต้องคงเป็น UNPAID ไว้ คืนเฉพาะเงินที่เข้ามาผิด
    if (booking.status !== 'PENDING' && (invoice!.status === 'UNPAID' || invoice!.status === 'VOID')) {
      await tx.update(invoices).set({ status: 'REFUND_PENDING' }).where(eq(invoices.id, invoice!.id))
    }
    await enqueue(tx, 'refund', { bookingId, chargeId: transactionId, amount }, { dedupeKey: `refund:${transactionId}`, now })
    return 'refunding'
  })
}
