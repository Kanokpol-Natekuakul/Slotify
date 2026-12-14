import type { ErrorResponse } from '@slotify/shared'
import type { FastifyInstance } from 'fastify'

/** error ที่ตั้งใจส่งให้ client เห็น */
export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
  }
}

export function registerErrorHandling(app: FastifyInstance) {
  app.setErrorHandler((error, request, reply) => {
    const { statusCode, code, message } = toClientError(error)
    if (statusCode >= 500) request.log.error(error)
    return reply.status(statusCode).send({ error: { code, message } } satisfies ErrorResponse)
  })

  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } } satisfies ErrorResponse),
  )
}

function toClientError(error: unknown) {
  if (error instanceof AppError) return error
  // error 4xx ของ Fastify เอง เช่น body ไม่ใช่ JSON
  if (error instanceof Error && 'statusCode' in error) {
    const statusCode = Number(error.statusCode)
    if (statusCode >= 400 && statusCode < 500) {
      return { statusCode, code: 'BAD_REQUEST', message: error.message }
    }
  }
  return { statusCode: 500, code: 'INTERNAL', message: 'Internal server error' }
}
