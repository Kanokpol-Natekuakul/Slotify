import type { FastifyInstance } from 'fastify'
import { AppError } from '../errors'
import { SESSION_COOKIE } from './session'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * เบราว์เซอร์ส่ง Origin มากับ request ที่เปลี่ยนข้อมูลเสมอ
 * ปฏิเสธ origin แปลกหน้า และปฏิเสธ request ที่มี session cookie แต่ไม่บอก origin
 */
export function registerCsrfCheck(app: FastifyInstance, allowedOrigins: string[]) {
  app.addHook('onRequest', async (request) => {
    if (SAFE_METHODS.has(request.method)) return
    const { origin } = request.headers
    const allowed = origin ? allowedOrigins.includes(origin) : !request.cookies[SESSION_COOKIE]
    if (!allowed) throw new AppError(403, 'BAD_ORIGIN', 'Origin not allowed')
  })
}
