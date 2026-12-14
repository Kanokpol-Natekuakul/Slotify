import type { Resource } from '@slotify/shared'
import { asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import type { FastifyInstance } from 'fastify'
import { resourcePhotos, resources } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { photoVersion } from './photo'

export function registerResourceRoutes(app: FastifyInstance, deps: AppDeps) {
  // ดูห้อง เวลาว่าง และราคาได้โดยไม่ต้อง login จะจองหรือจ่ายค่อยบังคับ
  app.get('/api/resources', async (): Promise<Resource[]> => {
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
        photoVersion,
      })
      .from(resources)
      .leftJoin(resourcePhotos, eq(resourcePhotos.resourceId, resources.id))
      .where(eq(resources.isActive, true))
      .orderBy(asc(resources.name))
  })

  app.get('/api/resources/:id/photo', async (request, reply) => {
    const { id } = z.object({ id: z.uuid() }).parse(request.params)
    const [photo] = await deps.db.select().from(resourcePhotos).where(eq(resourcePhotos.resourceId, id))
    if (!photo) throw new AppError(404, 'NOT_FOUND', 'No photo')
    return reply
      .header('content-type', photo.contentType)
      .header('x-content-type-options', 'nosniff')
      .header('cache-control', 'public, max-age=86400')
      .send(photo.bytes)
  })
}
