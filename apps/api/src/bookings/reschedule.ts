import type { SessionUser } from '@slotify/shared'
import { eq } from 'drizzle-orm'
import { bookingAuditLogs, bookings, invoices, resources } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { priceBooking } from '../pricing/price'
import { rulesForResource } from '../pricing/rules'
import { checkTimes, claimTime, expireStaleOverlaps } from './create'
import { cancellationPenalty } from './rules'

/** ย้ายเวลาในห้องเดิม แก้แถวเดิม constraint กันจองซ้อนจึงไม่เอาแถวนี้มาชนกับตัวเอง */
export async function rescheduleBooking({ db, clock }: AppDeps, id: string, actor: SessionUser, time: { startsAt: Date; endsAt: Date }) {
  const now = clock()
  await claimTime(() =>
    db.transaction(async (tx) => {
      // ลำดับล็อกเดียวกันทุกที่: booking ก่อน invoice
      const [booking] = await tx.select().from(bookings).where(eq(bookings.id, id)).for('update')
      if (!booking || booking.userId !== actor.id) throw new AppError(404, 'NOT_FOUND', 'Booking not found')
      const pending = booking.status === 'PENDING' && booking.dueAt > now
      if (!pending && booking.status !== 'CONFIRMED') throw new AppError(409, 'INVALID_TRANSITION', `Cannot reschedule ${booking.status}`)
      if (booking.startsAt <= now) throw new AppError(409, 'ALREADY_STARTED', 'This booking has already started')
      const [invoice] = await tx.select().from(invoices).where(eq(invoices.bookingId, id)).for('update')
      // ไม่อย่างนั้นคนที่ใกล้ถึงเวลาจะเลื่อนออกไปไกลแล้วค่อยยกเลิกฟรีได้
      if (!pending && cancellationPenalty(invoice!.total, booking.startsAt, now) > 0) {
        throw new AppError(409, 'RESCHEDULE_TOO_LATE', 'Too close to the start time to move this booking')
      }

      const [resource] = await tx.select().from(resources).where(eq(resources.id, booking.resourceId))
      if (!resource!.isActive) throw new AppError(404, 'NOT_FOUND', 'Resource not found')
      checkTimes(time, resource!, now)
      const price = priceBooking(resource!.baseHourlyRate, await rulesForResource(tx, resource!.id), time.startsAt, time.endsAt)
      // จ่ายแล้วต้องราคาเท่าเดิม ระบบยังไม่มีการเก็บเพิ่มหรือคืนส่วนต่าง
      if (!pending && price.total !== invoice!.total) throw new AppError(409, 'PRICE_CHANGED', 'The new time has a different price')

      const blockedUntil = new Date(time.endsAt.getTime() + resource!.bufferMinutes * 60_000)
      await expireStaleOverlaps(tx, resource!.id, time.startsAt, blockedUntil, now)
      // dueAt คงเดิม ไม่อย่างนั้นเลื่อนไปเรื่อย ๆ จะถือคิวได้โดยไม่จ่าย
      await tx.update(bookings).set({ ...time, blockedUntil }).where(eq(bookings.id, id))
      await tx.update(invoices).set({ lines: price.lines, subtotal: price.total, total: price.total }).where(eq(invoices.id, invoice!.id))
      await tx.insert(bookingAuditLogs).values({
        bookingId: id,
        fromStatus: booking.status,
        toStatus: booking.status,
        actorId: actor.id,
        reason: `rescheduled from ${booking.startsAt.toISOString()}`,
        createdAt: now,
      })
    }),
  )
}
