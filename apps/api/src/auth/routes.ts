import { loginRequest, registerRequest, type SessionUser } from '@slotify/shared'
import { eq } from 'drizzle-orm'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { users } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError, isPgError } from '../errors'
import { requireUser } from './guard'
import { hashPassword, verifyPassword } from './password'
import { createSession, revokeSession, SESSION_COOKIE, SESSION_TTL_SECONDS } from './session'

// ใช้ตอนไม่พบอีเมล ให้ใช้เวลาพอ ๆ กับตอนรหัสผิด
const dummyHash = hashPassword('not-a-real-password')

export function registerAuthRoutes(app: FastifyInstance, deps: AppDeps) {
  const { db, clock, config } = deps
  const cookieOptions = { path: '/', httpOnly: true, sameSite: 'lax', secure: config.COOKIE_SECURE } as const

  async function startSession(reply: FastifyReply, userId: string) {
    const token = await createSession(db, userId, clock())
    reply.setCookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: SESSION_TTL_SECONDS })
  }

  app.post('/api/auth/register', async (request, reply) => {
    const { email, name, password } = registerRequest.parse(request.body)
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
    const [user] = await db.select().from(users).where(eq(users.email, email))
    const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash))
    if (!user || !valid) throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password')
    await startSession(reply, user.id)
    return { id: user.id, email: user.email, name: user.name, role: user.role }
  })

  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE]
    if (token) await revokeSession(db, token, clock())
    return reply.clearCookie(SESSION_COOKIE, cookieOptions).status(204).send()
  })

  app.get('/api/auth/me', (request) => requireUser(deps, request))
}
