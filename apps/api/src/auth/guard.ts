import type { Role, SessionUser } from '@slotify/shared'
import type { FastifyRequest } from 'fastify'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { findSessionUser, SESSION_COOKIE } from './session'
import { findTokenUser } from './tokens'

export async function requireUser(deps: AppDeps, request: FastifyRequest): Promise<SessionUser> {
  const { db, clock } = deps
  const bearer = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1]
  const token = request.cookies[SESSION_COOKIE]
  // ส่ง Bearer มาก็ตัดสินด้วย Bearer เท่านั้น ไม่ตกไปใช้ cookie
  const user = bearer
    ? await findTokenUser(deps, bearer)
    : token
      ? await findSessionUser(db, token, clock())
      : undefined
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in')
  return user
}

export async function requireRole(deps: AppDeps, request: FastifyRequest, allowed: readonly Role[]) {
  const user = await requireUser(deps, request)
  if (!allowed.includes(user.role)) throw new AppError(403, 'FORBIDDEN', 'You do not have access')
  return user
}
