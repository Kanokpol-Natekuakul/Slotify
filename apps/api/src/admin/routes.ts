import { rateRuleInput, resourceInput, type AdminInvoice } from '@slotify/shared'
import { asc, desc, eq, inArray } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireRole } from '../auth/guard'
import { bookings, invoices, paymentTransactions, rateRules, resources, users } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError, isPgError } from '../errors'

const idParams = z.object({ id: z.uuid() })
const notFound = () => new AppError(404, 'NOT_FOUND', 'Not found')

async function orConflict<T>(work: Promise<T>) {
  try {
    return await work
  } catch (error) {
    if (isPgError(error, '23505')) throw new AppError(409, 'NAME_TAKEN', 'Name is already used')
    if (isPgError(error, '23503')) throw new AppError(400, 'VALIDATION', 'Resource does not exist')
    throw error
  }
}

export function registerAdminRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db } = deps

  // ทุก route ใน plugin นี้ต้องเป็น admin จะได้ไม่มี route ไหนลืมตรวจ
  app.register(
    async (admin) => {
      admin.addHook('preHandler', async (request) => {
        await requireRole(deps, request, ['admin'])
      })

      /** บิลล่าสุดพร้อมเงินที่เข้าออกและ payload ที่เก็บไว้ admin เท่านั้นเพราะ payload ของ gateway จริงมีข้อมูลลูกค้า */
      admin.get('/invoices', async (): Promise<AdminInvoice[]> => {
        const rows = await db
          .select({ booking: bookings, invoice: invoices, resourceName: resources.name, name: users.name, email: users.email })
          .from(invoices)
          .innerJoin(bookings, eq(bookings.id, invoices.bookingId))
          .innerJoin(resources, eq(resources.id, bookings.resourceId))
          .innerJoin(users, eq(users.id, bookings.userId))
          .orderBy(desc(invoices.createdAt))
          .limit(100)
        const moves = rows.length
          ? await db
              .select()
              .from(paymentTransactions)
              .where(inArray(paymentTransactions.bookingId, rows.map((r) => r.booking.id)))
              .orderBy(asc(paymentTransactions.id))
          : []
        return rows.map(({ booking, invoice, resourceName, name, email }) => ({
          bookingId: booking.id,
          customer: { name, email },
          resourceName,
          startsAt: booking.startsAt.toISOString(),
          bookingStatus: booking.status,
          total: invoice.total,
          penalty: invoice.penalty,
          status: invoice.status,
          transactions: moves
            .filter((m) => m.bookingId === booking.id)
            .map((m) => ({ type: m.type, amount: m.amount, externalTxId: m.externalTxId, at: m.createdAt.toISOString(), payload: m.rawPayload })),
        }))
      })

      admin.get('/resources', () => db.select().from(resources).orderBy(asc(resources.name)))

      admin.post('/resources', async (request, reply) => {
        const values = resourceInput.parse(request.body)
        const [created] = await orConflict(db.insert(resources).values(values).returning())
        return reply.status(201).send(created)
      })

      // ไม่มีการลบห้อง เพราะการจองเก่าอ้างถึงอยู่ ให้ปิดด้วย isActive แทน
      admin.put('/resources/:id', async (request) => {
        const { id } = idParams.parse(request.params)
        const values = resourceInput.parse(request.body)
        const [updated] = await orConflict(db.update(resources).set(values).where(eq(resources.id, id)).returning())
        if (!updated) throw notFound()
        return updated
      })

      admin.get('/rate-rules', () => db.select().from(rateRules).orderBy(asc(rateRules.priority), asc(rateRules.name)))

      admin.post('/rate-rules', async (request, reply) => {
        const values = rateRuleInput.parse(request.body)
        const [created] = await orConflict(db.insert(rateRules).values(values).returning())
        return reply.status(201).send(created)
      })

      admin.delete('/rate-rules/:id', async (request, reply) => {
        const { id } = idParams.parse(request.params)
        const deleted = await db.delete(rateRules).where(eq(rateRules.id, id)).returning({ id: rateRules.id })
        if (deleted.length === 0) throw notFound()
        return reply.status(204).send()
      })
    },
    { prefix: '/api/admin' },
  )
}
