import type { Booking } from '@slotify/shared'
import { and, desc, eq, type SQL } from 'drizzle-orm'
import type { Db } from '../db/client'
import { bookings, invoices, resources } from '../db/schema'

export async function selectBookings(db: Db, ...where: SQL[]): Promise<Booking[]> {
  const rows = await db
    .select({ booking: bookings, invoice: invoices, resourceName: resources.name })
    .from(bookings)
    .innerJoin(invoices, eq(invoices.bookingId, bookings.id))
    .innerJoin(resources, eq(resources.id, bookings.resourceId))
    .where(and(...where))
    .orderBy(desc(bookings.startsAt))
    .limit(200)

  return rows.map(({ booking, invoice, resourceName }) => ({
    id: booking.id,
    resourceId: booking.resourceId,
    resourceName,
    startsAt: booking.startsAt.toISOString(),
    endsAt: booking.endsAt.toISOString(),
    dueAt: booking.dueAt.toISOString(),
    status: booking.status,
    invoice: { total: invoice.total, penalty: invoice.penalty, status: invoice.status, lines: invoice.lines },
  }))
}
