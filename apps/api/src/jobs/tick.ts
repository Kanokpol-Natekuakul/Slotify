import { and, asc, eq, lt } from 'drizzle-orm'
import { expireBooking } from '../bookings/expire'
import { bookings } from '../db/schema'
import type { AppDeps } from '../deps'
import { drainOutbox } from './outbox'

export async function expireDueBookings({ db, clock }: AppDeps) {
  const now = clock()
  return db.transaction(async (tx) => {
    const due = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.status, 'PENDING'), lt(bookings.dueAt, now)))
      .orderBy(asc(bookings.id))
      .limit(100)
      // แถวที่ webhook กำลังถืออยู่ให้ข้ามไปก่อน
      .for('update', { skipLocked: true })
    for (const { id } of due) await expireBooking(tx, { id, status: 'PENDING' }, now)
    return due.length
  })
}

/** งานเบื้องหลังหนึ่งรอบ รันซ้ำได้โดยไม่เกิดผลซ้ำ */
export async function tick(deps: AppDeps) {
  await expireDueBookings(deps)
  await drainOutbox(deps)
}
