import { bangkokDate, bangkokTime } from '@slotify/shared'
import { eq, gte, lt } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireRole, requireUser } from '../auth/guard'
import { bookings } from '../db/schema'
import type { AppDeps } from '../deps'
import { cancelBooking, checkIn, complete } from './lifecycle'
import { selectBookings } from './queries'

const idParams = z.object({ id: z.uuid() })

export function registerLifecycleRoutes(app: FastifyInstance, deps: AppDeps) {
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
    return selectBookings(deps.db, gte(bookings.startsAt, bangkokTime(date, 0)), lt(bookings.startsAt, bangkokTime(date, 1440)))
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
