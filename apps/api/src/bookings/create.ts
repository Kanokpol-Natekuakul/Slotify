import { bangkokDate, bangkokTime, SLOT_MINUTES } from '@slotify/shared'
import { and, eq, gt, lt } from 'drizzle-orm'
import { bookingAuditLogs, bookings, invoices, resources } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError, isPgError } from '../errors'
import { priceBooking } from '../pricing/price'
import { rulesForResource } from '../pricing/rules'
import { expireBooking } from './expire'
import type { Tx } from './state'

export const PAYMENT_WINDOW_MINUTES = 15

interface NewBooking {
  userId: string
  resourceId: string
  startsAt: Date
  endsAt: Date
}

const invalid = (message: string) => new AppError(400, 'INVALID_TIME', message)

export function checkTimes({ startsAt, endsAt }: { startsAt: Date; endsAt: Date }, resource: { openMinute: number; closeMinute: number }, now: Date) {
  const slotMs = SLOT_MINUTES * 60_000
  if (startsAt <= now) throw invalid('Start time must be in the future')
  if (endsAt <= startsAt) throw invalid('End time must be after start time')
  if (startsAt.getTime() % slotMs !== 0 || endsAt.getTime() % slotMs !== 0) throw invalid(`Times must be on ${SLOT_MINUTES} minute steps`)
  const day = bangkokDate(startsAt)
  if (startsAt < bangkokTime(day, resource.openMinute) || endsAt > bangkokTime(day, resource.closeMinute)) {
    throw invalid('Outside opening hours')
  }
}

/** การจองที่เลยกำหนดจ่ายแต่ worker ยังไม่ได้เก็บ ต้องไม่ขวางคนจองใหม่ */
async function expireStaleOverlaps(tx: Tx, resourceId: string, startsAt: Date, blockedUntil: Date, now: Date) {
  const stale = await tx
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.resourceId, resourceId),
        eq(bookings.status, 'PENDING'),
        lt(bookings.dueAt, now),
        lt(bookings.startsAt, blockedUntil),
        gt(bookings.blockedUntil, startsAt),
      ),
    )
    .orderBy(bookings.id)
    .for('update')
  for (const { id } of stale) await expireBooking(tx, { id, status: 'PENDING' }, now)
}

async function insertBooking({ db, clock }: AppDeps, input: NewBooking) {
  const now = clock()
  return db.transaction(async (tx) => {
    const [resource] = await tx
      .select()
      .from(resources)
      .where(and(eq(resources.id, input.resourceId), eq(resources.isActive, true)))
    if (!resource) throw new AppError(404, 'NOT_FOUND', 'Resource not found')
    checkTimes(input, resource, now)

    const blockedUntil = new Date(input.endsAt.getTime() + resource.bufferMinutes * 60_000)
    await expireStaleOverlaps(tx, resource.id, input.startsAt, blockedUntil, now)

    const price = priceBooking(resource.baseHourlyRate, await rulesForResource(tx, resource.id), input.startsAt, input.endsAt)
    const [booking] = await tx
      .insert(bookings)
      .values({ ...input, blockedUntil, dueAt: new Date(now.getTime() + PAYMENT_WINDOW_MINUTES * 60_000), createdAt: now })
      .returning()
    await tx.insert(invoices).values({ bookingId: booking!.id, lines: price.lines, subtotal: price.total, total: price.total })
    await tx.insert(bookingAuditLogs).values({ bookingId: booking!.id, toStatus: 'PENDING', actorId: input.userId, reason: 'created', createdAt: now })
    return booking!.id
  })
}

export async function createBooking(deps: AppDeps, input: NewBooking) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await insertBooking(deps, input)
    } catch (error) {
      // ฐานข้อมูลเป็นผู้ตัดสินว่าเวลาชนกันหรือไม่
      if (isPgError(error, '23P01')) throw new AppError(409, 'SLOT_TAKEN', 'That time is already booked')
      // insert พร้อมกันบน exclusion constraint อาจ deadlock ให้ลองใหม่
      if (isPgError(error, '40P01') && attempt < 5) continue
      throw error
    }
  }
}
