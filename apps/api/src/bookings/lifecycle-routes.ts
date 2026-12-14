import { bangkokDate, bangkokTime, rescheduleRequest } from '@slotify/shared'
import { and, eq, gte, lt } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireRole, requireUser } from '../auth/guard'
import { bookings, users } from '../db/schema'
import type { AppDeps } from '../deps'
import { cancelBooking, checkIn, complete } from './lifecycle'
import { selectBookings } from './queries'
import { rescheduleBooking } from './reschedule'

const idParams = z.object({ id: z.uuid() })

export function registerLifecycleRoutes(app: FastifyInstance, deps: AppDeps) {
  app.patch('/api/bookings/:id', async (request) => {
    const user = await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    const body = rescheduleRequest.parse(request.body)
    await rescheduleBooking(deps, id, user, { startsAt: new Date(body.startsAt), endsAt: new Date(body.endsAt) })
    const [updated] = await selectBookings(deps.db, eq(bookings.id, id))
    return updated
  })

  app.post('/api/bookings/:id/cancel', async (request) => {
    const user = await requireUser(deps, request)
    const { id } = idParams.parse(request.params)
    await cancelBooking(deps, id, user)
    const [updated] = await selectBookings(deps.db, eq(bookings.id, id))
    return updated
  })

  app.get('/api/staff/bookings', async (request) => {
    await requireRole(deps, request, ['staff', 'admin'])
    const { date = bangkokDate(deps.clock()) } = z.object({ date: z.iso.date().optional() }).parse(request.query)
    const inDay = [gte(bookings.startsAt, bangkokTime(date, 0)), lt(bookings.startsAt, bangkokTime(date, 1440))]
    const [list, people] = await Promise.all([
      selectBookings(deps.db, ...inDay),
      deps.db
        .select({ bookingId: bookings.id, name: users.name, email: users.email })
        .from(bookings)
        .innerJoin(users, eq(users.id, bookings.userId))
        .where(and(...inDay)),
    ])
    const byBooking = new Map(people.map(({ bookingId, ...customer }) => [bookingId, customer]))
    // สอง query อ่านคนละจังหวะ การจองที่เพิ่งแทรกเข้ามาอาจยังไม่มีคู่ ให้รอรอบรีเฟรชถัดไป
    return list.flatMap((b) => {
      const customer = byBooking.get(b.id)
      return customer ? [{ ...b, customer }] : []
    })
  })

  for (const [path, action] of [
    ['check-in', checkIn],
    ['complete', complete],
  ] as const) {
    app.post(`/api/staff/bookings/:id/${path}`, async (request, reply) => {
      const staff = await requireRole(deps, request, ['staff', 'admin'])
      await action(deps, idParams.parse(request.params).id, staff)
      return reply.status(204).send()
    })
  }
}
