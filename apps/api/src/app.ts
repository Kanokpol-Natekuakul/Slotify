import cookie from '@fastify/cookie'
import type { HealthResponse } from '@slotify/shared'
import Fastify, { type FastifyServerOptions } from 'fastify'
import { registerCsrfCheck } from './auth/csrf'
import { registerTokenRoutes } from './auth/token-routes'
import { registerAdminRoutes } from './admin/routes'
import { registerAuthRoutes } from './auth/routes'
import { registerLifecycleRoutes } from './bookings/lifecycle-routes'
import { registerBookingRoutes } from './bookings/routes'
import type { AppDeps } from './deps'
import { registerApiDocs } from './docs/openapi'
import { registerErrorHandling } from './errors'
import { registerPaymentRoutes } from './payments/routes'
import { registerReportRoutes } from './reports/routes'
import { registerResourceRoutes } from './resources/routes'

export async function buildApp(deps: AppDeps, options: FastifyServerOptions = {}) {
  const app = Fastify(options)
  registerErrorHandling(app)
  await app.register(cookie)
  // ต้องมาก่อน route ทั้งหมด ไม่อย่างนั้นเอกสารจะไม่เห็น
  await registerApiDocs(app)
  registerCsrfCheck(app, deps.config.WEB_ORIGIN)

  app.get('/api/health', async (): Promise<HealthResponse> => {
    await deps.pool.query('select 1')
    return { status: 'ok' }
  })
  registerAuthRoutes(app, deps)
  registerTokenRoutes(app, deps)
  registerResourceRoutes(app, deps)
  registerBookingRoutes(app, deps)
  registerAdminRoutes(app, deps)
  registerLifecycleRoutes(app, deps)
  registerReportRoutes(app, deps)
  await registerPaymentRoutes(app, deps)

  return app
}
