import type { SessionUser } from '@slotify/shared'
import { and, eq, notExists, sql } from 'drizzle-orm'
import { bookings, invoices, outboxMessages, paymentTransactions } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { enqueue } from '../jobs/outbox'
import { cancellationPenalty, CHECK_IN_EARLY_MINUTES, NO_SHOW_AFTER_MINUTES } from './rules'
import { transition, type Tx } from './state'

const notFound = () => new AppError(404, 'NOT_FOUND', 'Booking not found')

async function lockBooking(tx: Tx, id: string) {
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update')
  if (!booking) throw notFound()
  return booking
}

export async function cancelBooking({ db, clock }: AppDeps, id: string, actor: SessionUser) {
  const now = clock()
  await db.transaction(async (tx) => {
    const booking = await lockBooking(tx, id)
    const isOwner = booking.userId === actor.id
    if (!isOwner && actor.role === 'member') throw notFound()
    if (booking.startsAt <= now) throw new AppError(409, 'ALREADY_STARTED', 'This booking has already started')

    const [invoice] = await tx.select().from(invoices).where(eq(invoices.bookingId, id)).for('update')
    const paid = invoice!.status === 'PAID'
    await transition(tx, { booking, to: 'CANCELLED', actorId: actor.id, reason: isOwner ? 'cancelled by owner' : 'cancelled by staff', now })

    if (!paid) {
      await tx.update(invoices).set({ status: 'VOID' }).where(eq(invoices.id, invoice!.id))
      return
    }
    // ร้านเป็นฝ่ายยกเลิก ไม่คิดค่าปรับ
    const penalty = isOwner ? cancellationPenalty(invoice!.total, booking.startsAt, now) : 0
    const refund = invoice!.total - penalty
    await tx
      .update(invoices)
      .set({ penalty, status: refund > 0 ? 'REFUND_PENDING' : 'PAID' })
      .where(eq(invoices.id, invoice!.id))
    if (refund === 0) return
    const [charge] = await tx
      .select()
      .from(paymentTransactions)
      .where(
        and(
          eq(paymentTransactions.bookingId, id),
          eq(paymentTransactions.type, 'CHARGE'),
          // charge ที่ถูกปฏิเสธ (ยอดผิดหรือจ่ายซ้ำ) เข้าคิวคืนเงินไปแล้ว ต้องเอาใบที่จ่ายการจองจริง
          notExists(
            tx
              .select({ id: outboxMessages.id })
              .from(outboxMessages)
              .where(eq(outboxMessages.dedupeKey, sql`'refund:' || ${paymentTransactions.externalTxId}`)),
          ),
        ),
      )
    await enqueue(tx, 'refund', { bookingId: id, chargeId: charge!.externalTxId, amount: refund }, { dedupeKey: `refund:${charge!.externalTxId}`, now })
  })
}

export async function checkIn({ db, clock }: AppDeps, id: string, staff: SessionUser) {
  const now = clock()
  await db.transaction(async (tx) => {
    const booking = await lockBooking(tx, id)
    const earliest = booking.startsAt.getTime() - CHECK_IN_EARLY_MINUTES * 60_000
    const latest = Math.min(booking.startsAt.getTime() + NO_SHOW_AFTER_MINUTES * 60_000, booking.endsAt.getTime())
    if (now.getTime() < earliest || now.getTime() > latest) {
      throw new AppError(409, 'OUTSIDE_CHECK_IN_WINDOW', 'Check-in is not open for this booking')
    }
    await transition(tx, { booking, to: 'CHECKED_IN', actorId: staff.id, reason: 'checked in', now })
  })
}

export async function complete({ db, clock }: AppDeps, id: string, staff: SessionUser) {
  const now = clock()
  await db.transaction(async (tx) => {
    const booking = await lockBooking(tx, id)
    await transition(tx, { booking, to: 'COMPLETED', actorId: staff.id, reason: 'completed by staff', now })
  })
}
