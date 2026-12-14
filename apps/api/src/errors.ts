import type { ErrorResponse } from '@slotify/shared'
import type { FastifyInstance } from 'fastify'
import { ZodError } from 'zod'

/** error ที่ตั้งใจส่งให้ client เห็น */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly retryAfterSeconds?: number,
  ) {
    super(message)
  }
}

/** drizzle ห่อ error ของ Postgres ไว้ใน cause */
export function isPgError(error: unknown, code: string): boolean {
  if (!(error instanceof Error)) return false
  return ('code' in error && error.code === code) || isPgError(error.cause, code)
}

export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    const { statusCode, code, message } = toClientError(error)
    if (statusCode >= 500) request.log.error(error)
    if (error instanceof AppError && error.retryAfterSeconds) reply.header('retry-after', error.retryAfterSeconds)
    return reply.status(statusCode).send({ error: { code, message } } satisfies ErrorResponse)
  })

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } } satisfies ErrorResponse),
  )
}

function toClientError(error: unknown) {
  if (error instanceof AppError) return error
  if (error instanceof ZodError) {
    const message = error.issues.map((i) => `${i.path.join('.') || 'body'}: ${i.message}`).join(', ')
    return { statusCode: 400, code: 'VALIDATION', message }
  }
  // error 4xx ของ Fastify เอง เช่น body ไม่ใช่ JSON
  if (error instanceof Error && 'statusCode' in error) {
    const statusCode = Number(error.statusCode)
    if (statusCode >= 400 && statusCode < 500) {
      return { statusCode, code: 'BAD_REQUEST', message: error.message }
    }
  }
  return { statusCode: 500, code: 'INTERNAL', message: 'Internal server error' }
}
