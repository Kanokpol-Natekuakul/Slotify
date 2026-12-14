import { changePasswordRequest, loginRequest, registerRequest, type SessionUser } from '@slotify/shared'
import { and, eq, isNull } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { refreshTokens, users } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError, isPgError } from '../errors'
import { checkCredentials } from './credentials'
import { requireUser } from './guard'
import { hashPassword } from './password'
import { createSession, revokeOtherSessions, revokeSession, SESSION_COOKIE, SESSION_TTL_SECONDS } from './session'

export function registerAuthRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db, clock, config } = deps
  const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE } as const

  async function startSession(reply: FastifyReply, userId: string) {
    const token = await createSession(db, userId, clock())
    reply.setCookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_SECONDS })
  }

  app.post('/api/auth/register', async (request, reply) => {
    const { email, name, password } = registerRequest.parse(request.body)
    // ปิดไว้ก่อนเมื่อนับไม่ได้ เหมือน login
    const attempt = await deps.registerLimiter.hit('register').catch(() => {
      throw new AppError(503, 'REGISTER_UNAVAILABLE', 'Sign up is temporarily unavailable')
    })
    if (!attempt.allowed) {
      throw new AppError(429, 'TOO_MANY_SIGNUPS', 'Too many new accounts right now, try again later', attempt.retryAfterSeconds)
    }
    const passwordHash = await hashPassword(password)
    try {
      const [user] = await db
        .insert(users)
        .values({ email, name, passwordHash })
        .returning({ id: users.id, email: users.email, name: users.name, role: users.role })
      await startSession(reply, user!.id)
      return reply.status(201).send(user satisfies SessionUser | undefined)
    } catch (error) {
      if (isPgError(error, '23505')) throw new AppError(409, 'EMAIL_TAKEN', 'Email is already registered')
      throw error
    }
  })

  app.post('/api/auth/login', async (request, reply): Promise<SessionUser> => {
    const { email, password } = loginRequest.parse(request.body)
    const user = await checkCredentials(deps, email, password)
    await startSession(reply, user.id)
    return user
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE]
    if (token) await revokeSession(db, token, clock())
    return reply.clearCookie(SESSION_COOKIE, cookieOptions).status(204).send()
  })

  app.post('/api/auth/password', async (request, reply) => {
    const user = await requireUser(deps, request)
    const { currentPassword, newPassword } = changePasswordRequest.parse(request.body)
    // ผ่านเพดานเดียวกับ login คนที่ได้ session ไปจะได้ไม่มีที่เดารหัสแบบไม่จำกัด
    await checkCredentials(deps, user.email, currentPassword)
    await db.update(users).set({ passwordHash: await hashPassword(newPassword) }).where(eq(users.id, user.id))
    await revokeOtherSessions(db, user.id, request.cookies[SESSION_COOKIE], clock())
    await db.update(refreshTokens).set({ revokedAt: clock() }).where(and(eq(refreshTokens.userId, user.id), isNull(refreshTokens.revokedAt)))
    return reply.status(204).send()
  })

  app.get('/api/auth/me', (request) => requireUser(deps, request))
}
