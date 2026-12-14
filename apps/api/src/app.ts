import type { HealthResponse } from '@slotify/shared'
import Fastify, { type FastifyServerOptions } from 'fastify'
import type { Database } from './db/client'
import { registerErrorHandling } from './errors'

export function buildApp({ pool }: Pick<Database, 'pool'>, options: FastifyServerOptions = {}) {
  const app = Fastify(options)
  registerErrorHandling(app)

  app.get('/api/health', async (): Promise<HealthResponse> => {
    await pool.query('select 1')
    return { status: 'ok' }
  })

  return app
}
