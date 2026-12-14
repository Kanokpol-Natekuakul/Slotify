import { eq } from 'drizzle-orm'
import { invoices } from '../db/schema'
import { transition, type Tx } from './state'

/** เกินกำหนดจ่าย: ปล่อยคิวและยกเลิกบิล ผู้เรียกล็อกแถว booking ไว้แล้ว */
export async function expireBooking(tx: Tx, booking: { id: string; status: 'PENDING' }, now: Date) {
  await transition(tx, { booking, to: 'EXPIRED', actorId: null, reason: 'payment window passed', now })
  await tx.update(invoices).set({ status: 'VOID' }).where(eq(invoices.bookingId, booking.id))
}
