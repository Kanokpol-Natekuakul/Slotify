import type { BookingStatus } from '@slotify/shared'
import { and, eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { bookingAuditLogs, bookings } from '../db/schema'
import { AppError } from '../errors'
import { enqueue } from '../jobs/outbox'

export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0]

/** การเปลี่ยนสถานะที่ทำได้ นอกจากนี้ถูกปฏิเสธทั้งหมด */
const transitions: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'EXPIRED'],
  CONFIRMED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
  NO_SHOW: [],
}

interface Change {
  booking: { id: string; status: BookingStatus }
  to: BookingStatus
  actorId: string | null
  reason: string
  now: Date
}

const notifyOn = { CONFIRMED: 'confirmed', CANCELLED: 'cancelled', EXPIRED: 'expired', NO_SHOW: 'no_show' } as const

/** ผู้เรียกต้องล็อกแถว booking (FOR UPDATE) ไว้แล้วใน transaction นี้ */
export async function transition(tx: Tx, { booking, to, actorId, reason, now }: Change) {
  const invalid = new AppError(409, 'INVALID_TRANSITION', `Cannot change ${booking.status} to ${to}`)
  if (!transitions[booking.status].includes(to)) throw invalid
  const updated = await tx
    .update(bookings)
    .set({ status: to })
    .where(and(eq(bookings.id, booking.id), eq(bookings.status, booking.status)))
    .returning({ id: bookings.id })
  if (updated.length === 0) throw invalid
  await tx.insert(bookingAuditLogs).values({ bookingId: booking.id, fromStatus: booking.status, toStatus: to, actorId, reason, createdAt: now })
  // แจ้งเตือนเขียนใน transaction เดียวกัน ถ้า rollback ก็ไม่ถูกส่ง
  if (to in notifyOn) await enqueue(tx, 'notify', { bookingId: booking.id, kind: notifyOn[to as keyof typeof notifyOn] }, { now })
}
