import type { Role, SessionUser } from '@slotify/shared'
import type { FastifyRequest } from 'fastify'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { findSessionUser, SESSION_COOKIE } from './session'

export async function requireUser({ db, clock }: AppDeps, request: FastifyRequest): Promise<SessionUser> {
  const token = request.cookies[SESSION_COOKIE]
  const user = token ? await findSessionUser(db, token, clock()) : undefined
  if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in')
  return user
}

export async function requireRole(deps: AppDeps, request: FastifyRequest, allowed: readonly Role[]) {
  const user = await requireUser(deps, request)
  if (!allowed.includes(user.role)) throw new AppError(403, 'FORBIDDEN', 'You do not have access')
  return user
}
