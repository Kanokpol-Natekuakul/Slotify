import type { SessionUser } from '@slotify/shared'
import { eq } from 'drizzle-orm'
import { createHash } from 'node:crypto'
import { users } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'
import { hashPassword, verifyPassword } from './password'

// ใช้ตอนไม่พบอีเมล ให้ใช้เวลาพอ ๆ กับตอนรหัสผิด
const dummyHash = hashPassword('not-a-real-password')

/**
 * นับตามบัญชี ไม่นับตาม IP: หลัง proxy ของ Next ทุกคนมี IP เดียวกัน
 * และ X-Forwarded-For เป็นค่าที่ผู้เรียกตั้งเองได้ อีเมลเก็บเป็น hash ใน Redis
 */
const attemptKey = (email: string) => `login:${createHash('sha256').update(email).digest('hex')}`

/** ทุกทางที่ตรวจรหัสผ่านต้องผ่านฟังก์ชันนี้ เพดานจึงครอบทั้งเว็บและ API client */
export async function checkCredentials({ db, loginLimiter }: AppDeps, email: string, password: string): Promise<SessionUser> {
  const key = attemptKey(email)
  // นับก่อนตรวจรหัส คำขอที่ยิงมาพร้อมกันจึงหลุดเพดานไม่ได้
  const attempt = await loginLimiter.hit(key).catch(() => {
    // ปิดไว้ก่อนเมื่อนับไม่ได้ ไม่อย่างนั้น Redis ล่มคือเดารหัสได้ไม่จำกัด
    throw new AppError(503, 'LOGIN_UNAVAILABLE', 'Sign in is temporarily unavailable')
  })
  if (!attempt.allowed) {
    throw new AppError(429, 'TOO_MANY_ATTEMPTS', 'Too many failed attempts, try again later', attempt.retryAfterSeconds)
  }
  const [user] = await db.select().from(users).where(eq(users.email, email))
  const valid = await verifyPassword(password, user?.passwordHash ?? (await dummyHash))
  if (!user || !valid) throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password')
  await loginLimiter.reset(key)
  return { id: user.id, email: user.email, name: user.name, role: user.role }
}
