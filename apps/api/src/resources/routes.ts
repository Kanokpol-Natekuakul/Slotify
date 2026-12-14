import type { Resource } from '@slotify/shared'
import { asc, eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { requireUser } from '../auth/guard'
import { resources } from '../db/schema'
import type { AppDeps } from '../deps'

export function registerResourceRoutes(app: FastifyInstance, deps: AppDeps) {
  app.get('/api/resources', async (request): Promise<Resource[]> => {
    await requireUser(deps, request)
    return deps.db
      .select({
        id: resources.id,
        name: resources.name,
        type: resources.type,
        description: resources.description,
        baseHourlyRate: resources.baseHourlyRate,
        bufferMinutes: resources.bufferMinutes,
        openMinute: resources.openMinute,
        closeMinute: resources.closeMinute,
      })
      .from(resources)
      .where(eq(resources.isActive, true))
      .orderBy(asc(resources.name))
  })
}
