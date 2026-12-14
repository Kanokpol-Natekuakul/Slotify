import { and, asc, eq, isNull, lt, lte, sql } from 'drizzle-orm'
import { z } from 'zod'
import { formatDateTime } from '@slotify/shared'
import type { Tx } from '../bookings/state'
import { bookings, invoices, outboxMessages, paymentTransactions, resources } from '../db/schema'
import type { JobDeps } from '../deps'

const MAX_ATTEMPTS = 8

export const notifications = {
  confirmed: 'ยืนยันการจองแล้ว',
  cancelled: 'ยกเลิกการจองแล้ว',
  expired: 'การจองหมดอายุเพราะไม่ได้ชำระเงิน',
  no_show: 'ไม่ได้มาตามเวลาที่จอง',
  reminder: 'ใกล้ถึงเวลาที่จองแล้ว',
} as const

const messages = {
  notify: z.object({ bookingId: z.uuid(), kind: z.enum(Object.keys(notifications) as [keyof typeof notifications]) }),
  refund: z.object({ bookingId: z.uuid(), chargeId: z.string(), amount: z.number().int().positive() }),
}
type Messages = { [K in keyof typeof messages]: z.infer<(typeof messages)[K]> }

export async function enqueue<K extends keyof Messages>(tx: Tx, type: K, payload: Messages[K], options: { dedupeKey?: string; now: Date }) {
  await tx
    .insert(outboxMessages)
    .values({ type, payload, dedupeKey: options.dedupeKey, availableAt: options.now, createdAt: options.now })
    .onConflictDoNothing()
}

type Handlers = { [K in keyof Messages]: (deps: JobDeps, tx: Tx, payload: Messages[K], messageId: number) => Promise<void> }

const handlers: Handlers = {
  async notify({ notifier }, tx, { bookingId, kind }) {
    const [row] = await tx
      .select({ startsAt: bookings.startsAt, room: resources.name })
      .from(bookings)
      .innerJoin(resources, eq(resources.id, bookings.resourceId))
      .where(eq(bookings.id, bookingId))
    if (!row) return
    // ช่องแจ้งเตือนอาจเป็นห้องรวม จึงไม่ใส่ชื่อหรืออีเมลผู้จอง
    await notifier.send(`${notifications[kind]}: ${row.room} ${formatDateTime(row.startsAt)} (#${bookingId.slice(0, 8)})`)
  },
  async refund({ payments, clock }, tx, { bookingId, chargeId, amount }, messageId) {
    const { refundId } = await payments.refund({ chargeId, amount, idempotencyKey: `outbox-${messageId}` })
    await tx
      .insert(paymentTransactions)
      .values({ bookingId, provider: payments.name, externalTxId: refundId, type: 'REFUND', amount, rawPayload: { chargeId }, createdAt: clock() })
      .onConflictDoNothing()
    const [invoice] = await tx.select().from(invoices).where(eq(invoices.bookingId, bookingId)).for('update')
    if (invoice?.status !== 'REFUND_PENDING') return
    await tx
      .update(invoices)
      .set({ status: amount < invoice.total ? 'PARTIALLY_REFUNDED' : 'REFUNDED' })
      .where(eq(invoices.id, invoice.id))
  },
}

function dispatch<K extends keyof Messages>(deps: JobDeps, tx: Tx, type: K, payload: unknown, messageId: number) {
  // schema ของ type เดียวกับ handler แต่ TypeScript โยงสองตารางให้เองไม่ได้
  return handlers[type](deps, tx, messages[type].parse(payload) as Messages[K], messageId)
}

/** ทำงานหนึ่งชิ้น คืน false เมื่อไม่มีงานค้าง */
async function processOne(deps: JobDeps) {
  const now = deps.clock()
  let claimed: number | undefined
  try {
    return await deps.db.transaction(async (tx) => {
      const [message] = await tx
        .select()
        .from(outboxMessages)
        .where(and(isNull(outboxMessages.processedAt), lte(outboxMessages.availableAt, now), lt(outboxMessages.attempts, MAX_ATTEMPTS)))
        .orderBy(asc(outboxMessages.id))
        .limit(1)
        // worker หลายตัวจะไม่หยิบงานเดียวกัน
        .for('update', { skipLocked: true })
      if (!message) return false
      claimed = message.id
      await dispatch(deps, tx, message.type as keyof Messages, message.payload, message.id)
      await tx.update(outboxMessages).set({ processedAt: now }).where(eq(outboxMessages.id, message.id))
      return true
    })
  } catch (error) {
    if (claimed === undefined) throw error
    // transaction ถูก rollback แล้ว บันทึกความล้มเหลวและเว้นช่วงก่อนลองใหม่
    await deps.db
      .update(outboxMessages)
      .set({
        attempts: sql`${outboxMessages.attempts} + 1`,
        availableAt: sql`${now.toISOString()}::timestamptz + interval '1 minute' * power(2, ${outboxMessages.attempts})`,
        lastError: String(error),
      })
      .where(eq(outboxMessages.id, claimed))
    return true
  }
}

export async function drainOutbox(deps: JobDeps) {
  let processed = 0
  while (processed < 100 && (await processOne(deps))) processed++
  return processed
}
