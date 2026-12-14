import { and, asc, eq, gt, lt, lte } from 'drizzle-orm'
import { expireBooking } from '../bookings/expire'
import { bookings } from '../db/schema'
import { NO_SHOW_AFTER_MINUTES } from '../bookings/rules'
import type { JobDeps } from '../deps'
import { transition } from '../bookings/state'
import { drainOutbox, enqueue } from './outbox'

const REMIND_BEFORE_MINUTES = 60

export async function expireDueBookings({ db, clock }: JobDeps) {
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

/** ไม่ check-in ภายในเวลาผ่อนผัน: ปล่อยห้อง เงินไม่คืน */
export async function markNoShows({ db, clock }: JobDeps) {
  const now = clock()
  const cutoff = new Date(now.getTime() - NO_SHOW_AFTER_MINUTES * 60_000)
  return db.transaction(async (tx) => {
    const late = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.status, 'CONFIRMED'), lt(bookings.startsAt, cutoff)))
      .orderBy(asc(bookings.id))
      .limit(100)
      .for('update', { skipLocked: true })
    for (const { id } of late) {
      await transition(tx, { booking: { id, status: 'CONFIRMED' }, to: 'NO_SHOW', actorId: null, reason: 'did not check in', now })
    }
    return late.length
  })
}

export async function completeFinished({ db, clock }: JobDeps) {
  const now = clock()
  return db.transaction(async (tx) => {
    const done = await tx
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.status, 'CHECKED_IN'), lte(bookings.endsAt, now)))
      .orderBy(asc(bookings.id))
      .limit(100)
      .for('update', { skipLocked: true })
    for (const { id } of done) {
      await transition(tx, { booking: { id, status: 'CHECKED_IN' }, to: 'COMPLETED', actorId: null, reason: 'time ended', now })
    }
    return done.length
  })
}

export async function queueReminders({ db, clock }: JobDeps) {
  const now = clock()
  const soon = new Date(now.getTime() + REMIND_BEFORE_MINUTES * 60_000)
  await db.transaction(async (tx) => {
    const upcoming = await tx
      .select({ id: bookings.id, startsAt: bookings.startsAt })
      .from(bookings)
      .where(and(eq(bookings.status, 'CONFIRMED'), gt(bookings.startsAt, now), lte(bookings.startsAt, soon)))
    // dedupeKey ทำให้แต่ละเวลาที่จองถูกเตือนครั้งเดียว ถ้าเลื่อนเวลาก็เตือนใหม่
    for (const { id, startsAt } of upcoming) {
      await enqueue(tx, 'notify', { bookingId: id, kind: 'reminder' }, { dedupeKey: `reminder:${id}:${startsAt.toISOString()}`, now })
    }
  })
}

/** งานเบื้องหลังหนึ่งรอบ รันซ้ำได้โดยไม่เกิดผลซ้ำ */
export async function tick(deps: JobDeps) {
  await expireDueBookings(deps)
  await markNoShows(deps)
  await completeFinished(deps)
  await queueReminders(deps)
  await drainOutbox(deps)
}
