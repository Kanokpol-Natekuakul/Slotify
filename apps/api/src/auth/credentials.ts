import type { SessionUser } from '@slotify/shared'
import { eq } from 'drizzle-orm'
import type { Db } from '../db/client'
import { users } from '../db/schema'
import { AppError } from '../errors'
import { hashPassword, verifyPassword } from './password'

// ใช้ตอนไม่พบอีเมล ให้ใช้เวลาพอ ๆ กับตอนรหัสผิด
const dummyHash = hashPassword('not-a-real-password')

export async function checkCredentials(db: Db, email: string, password: string): Promise<SessionUser> {
  const [user] = await db.select().from(users).where(eq(users.email, email))
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash))
  if (!user || !valid) throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password')
  return { id: user.id, email: user.email, name: user.name, role: user.role }
}
