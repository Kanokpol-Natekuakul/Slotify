import { rateRuleInput, resourceInput, type AdminInvoice, roleInput, type AdminUser } from '@slotify/shared'
import { asc, desc, eq, getTableColumns, inArray } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireRole } from '../auth/guard'
import { bookings, invoices, paymentTransactions, rateRules, resourcePhotos, resources, users } from '../db/schema'
import type { AppDeps } from '../deps'
import { imageType, MAX_PHOTO_BYTES, photoVersion } from '../resources/photo'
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

      admin.get('/users', async (): Promise<AdminUser[]> => {
        const rows = await db
          .select({ id: users.id, email: users.email, name: users.name, role: users.role, createdAt: users.createdAt })
          .from(users)
          .orderBy(asc(users.createdAt), asc(users.email))
          .limit(500)
        return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))
      })

      admin.patch('/users/:id', async (request, reply) => {
        const { id } = z.object({ id: z.uuid() }).parse(request.params)
        const { role } = roleInput.parse(request.body)
        await db.transaction(async (tx) => {
          // ล็อกแถว admin ก่อนนับ ไม่อย่างนั้น admin สองคนลดสิทธิ์กันพร้อมกันได้จนไม่เหลือ
          const admins = await tx.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).orderBy(asc(users.id)).for('update')
          if (role !== 'admin' && admins.length === 1 && admins[0]!.id === id) {
            throw new AppError(409, 'LAST_ADMIN', 'There must be at least one admin')
          }
          const updated = await tx.update(users).set({ role }).where(eq(users.id, id)).returning({ id: users.id })
          if (updated.length === 0) throw new AppError(404, 'NOT_FOUND', 'User not found')
        })
        return reply.status(204).send()
      })

      admin.get('/resources', () =>
        db
          .select({ ...getTableColumns(resources), photoVersion })
          .from(resources)
          .leftJoin(resourcePhotos, eq(resourcePhotos.resourceId, resources.id))
          .orderBy(asc(resources.name)),
      )

      // plugin แยก เพื่อให้ route รูปรับ body ดิบโดยไม่กระทบ route อื่น ยังอยู่ใต้การตรวจสิทธิ์ของ admin
      admin.register(async (files) => {
        files.removeAllContentTypeParsers()
        files.addContentTypeParser('*', { parseAs: 'buffer' }, (_request, body, done) => done(null, body))

        files.put('/resources/:id/photo', { bodyLimit: MAX_PHOTO_BYTES }, async (request, reply) => {
          const { id } = idParams.parse(request.params)
          const bytes = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0)
          const contentType = imageType(bytes)
          if (!contentType) throw new AppError(400, 'BAD_IMAGE', 'Upload a JPEG, PNG or WebP image')
          const photo = { contentType, bytes, updatedAt: deps.clock() }
          await orConflict(db.insert(resourcePhotos).values({ resourceId: id, ...photo }).onConflictDoUpdate({ target: resourcePhotos.resourceId, set: photo }))
          return reply.status(204).send()
        })

        files.delete('/resources/:id/photo', async (request, reply) => {
          const { id } = idParams.parse(request.params)
          await db.delete(resourcePhotos).where(eq(resourcePhotos.resourceId, id))
          return reply.status(204).send()
        })
      })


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
