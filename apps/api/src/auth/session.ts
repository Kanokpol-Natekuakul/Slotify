import { and, eq, gt, isNull } from 'drizzle-orm'
import { createHash, randomBytes } from 'node:crypto'
import type { Db } from '../db/client'
import { sessions, users } from '../db/schema'

export const SESSION_COOKIE = 'slotify_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createSession(db: Db, userId: string, now: Date) {
  const token = randomBytes(32).toString('base64url')
  await db.insert(sessions).values({
    userId,
    tokenHash: sha256(token),
    expiresAt: new Date(now.getTime() + SESSION_TTL_SECONDS * 1000),
  })
  return token
}

export async function findSessionUser(db: Db, token: string, now: Date) {
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.tokenHash, sha256(token)), isNull(sessions.revokedAt), gt(sessions.expiresAt, now)))
  return user
}

export async function revokeSession(db: Db, token: string, now: Date) {
  await db.update(sessions).set({ revokedAt: now }).where(eq(sessions.tokenHash, sha256(token)))
}
