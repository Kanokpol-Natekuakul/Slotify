import { bangkokTime, createBookingRequest, type BookingEvent, type BusyRange } from '@slotify/shared'
import { and, asc, eq, gt, inArray, lt, ne, or } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireUser } from '../auth/guard'
import { bookingAuditLogs, bookings, resources } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { priceBooking } from '../pricing/price'
import { rulesForResource } from '../pricing/rules'
import { checkTimes, createBooking } from './create'
import { selectBookings } from './queries'

const idParams = z.object({ id: z.uuid() })

export function registerBookingRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db, clock } = deps

  app.post('/api/bookings', async (request, reply) => {
    const user = await requireUser(deps, request)
    const body = createBookingRequest.parse(request.body)
    const id = await createBooking(deps, {
      userId: user.id,
      resourceId: body.resourceId,
      startsAt: new Date(body.startsAt),
      endsAt: new Date(body.endsAt),
    })
    const [created] = await selectBookings(db, eq(bookings.id, id))
    return reply.status(201).send(created)
  })

  /** ราคาก่อนกดจอง คิดด้วยฟังก์ชันเดียวกับตอนจองจริง */
  app.post('/api/bookings/quote', async (request) => {
    await requireUser(deps, request)
    const body = createBookingRequest.parse(request.body)
    const [resource] = await db
      .select()
      .from(resources)
      .where(and(eq(resources.id, body.resourceId), eq(resources.isActive, true)))
    if (!resource) throw new AppError(404, 'NOT_FOUND', 'Resource not found')
    const startsAt = new Date(body.startsAt)
    const endsAt = new Date(body.endsAt)
    checkTimes({ startsAt, endsAt }, resource, clock())
    return priceBooking(resource.baseHourlyRate, await rulesForResource(db, resource.id), startsAt, endsAt)
  })

  app.get('/api/bookings', async (request) => {
    const user = await requireUser(deps, request)
    return selectBookings(db, eq(bookings.userId, user.id))
  })

  app.get('/api/bookings/:id', async (request) => {
    const user = await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    const own = user.role === 'member' ? [eq(bookings.userId, user.id)] : []
    const [found] = await selectBookings(db, eq(bookings.id, id), ...own)
    // ของคนอื่นตอบเหมือนไม่มี จะได้ไม่บอกว่ามี id นี้อยู่
    if (!found) throw new AppError(404, 'NOT_FOUND', 'Booking not found')
    return found
  })

  app.get('/api/bookings/:id/history', async (request): Promise<BookingEvent[]> => {
    const user = await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    const own = user.role === 'member' ? [eq(bookings.userId, user.id)] : []
    const [found] = await db.select({ id: bookings.id }).from(bookings).where(and(eq(bookings.id, id), ...own))
    if (!found) throw new AppError(404, 'NOT_FOUND', 'Booking not found')
    const rows = await db.select().from(bookingAuditLogs).where(eq(bookingAuditLogs.bookingId, id)).orderBy(asc(bookingAuditLogs.id))
    return rows.map((r) => ({
      fromStatus: r.fromStatus,
      toStatus: r.toStatus,
      reason: r.reason,
      by: r.actorId === null ? 'system' : r.actorId === user.id ? 'you' : 'staff',
      at: r.createdAt.toISOString(),
    }))
  })

  /** ช่วงราคาตลอดเวลาเปิดของวัน ให้หน้าตารางบอกว่าช่องไหนแพงกว่าปกติ */
  app.get('/api/resources/:id/prices', async (request) => {
    await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    const { date } = z.object({ date: z.iso.date() }).parse(request.query)
    const [resource] = await db.select().from(resources).where(and(eq(resources.id, id), eq(resources.isActive, true)))
    if (!resource) throw new AppError(404, 'NOT_FOUND', 'Resource not found')
    const rules = await rulesForResource(db, id)
    return priceBooking(resource.baseHourlyRate, rules, bangkokTime(date, resource.openMinute), bangkokTime(date, resource.closeMinute)).lines
  })

  app.get('/api/resources/:id/busy', async (request): Promise<BusyRange[]> => {
    await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    const { date } = z.object({ date: z.iso.date() }).parse(request.query)
    const rows = await db
      .select({ startsAt: bookings.startsAt, blockedUntil: bookings.blockedUntil })
      .from(bookings)
      .where(
        and(
          eq(bookings.resourceId, id),
          inArray(bookings.status, ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED']),
          or(ne(bookings.status, 'PENDING'), gt(bookings.dueAt, clock())),
          lt(bookings.startsAt, bangkokTime(date, 1440)),
          gt(bookings.blockedUntil, bangkokTime(date, 0)),
        ),
      )
      .orderBy(asc(bookings.startsAt))
    return rows.map((r) => ({ startsAt: r.startsAt.toISOString(), blockedUntil: r.blockedUntil.toISOString() }))
  })
}
