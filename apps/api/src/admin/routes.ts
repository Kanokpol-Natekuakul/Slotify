import { rateRuleInput, resourceInput } from '@slotify/shared'
import { asc, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { requireRole } from '../auth/guard'
import { rateRules, resources } from '../db/schema'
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
