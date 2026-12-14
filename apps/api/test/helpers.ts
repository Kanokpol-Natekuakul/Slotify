import { sql } from 'drizzle-orm'
import { Redis } from 'ioredis'
import { buildApp } from '../src/app'
import { createRedisLimiter, REGISTER_LIMIT } from '../src/auth/rate-limit'
import { hashPassword } from '../src/auth/password'
import { loadConfig } from '../src/config'
import { createDb } from '../src/db/client'
import { resources, users } from '../src/db/schema'
import { mockProvider } from '../src/payments/provider'
import { testDatabaseUrl } from './env'

export const ORIGIN = 'http://localhost:3000'
export const PASSWORD = 'test-password-123'

export async function createTestApp() {
  // database 1 ของ Redis แยกจากของ dev เพราะล้างทุกเทส
  const redisUrl = new URL(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379')
  redisUrl.pathname = '/1'
  const config = loadConfig({ DATABASE_URL: testDatabaseUrl(), WEB_ORIGIN: ORIGIN, REDIS_URL: redisUrl.toString() })
  const redis = new Redis(config.REDIS_URL)
  const loginLimiter = createRedisLimiter(config.REDIS_URL)
  const registerLimiter = createRedisLimiter(config.REDIS_URL, REGISTER_LIMIT)
  const database = createDb(config.DATABASE_URL)
  /** เวลาที่เทสกำหนดเอง 2027-01-10 09:00 เวลาไทย */
  const time = { now: new Date('2027-01-10T02:00:00Z') }
  const sent: string[] = []
  const notifier = { send: async (text: string) => void sent.push(text) }
  const deps = { ...database, config, clock: () => time.now, payments: mockProvider, notifier, loginLimiter, registerLimiter }
  const app = await buildApp(deps)

  return {
    app,
    deps,
    time,
    sent,
    db: database.db,
    async reset() {
      sent.length = 0
      await redis.flushdb()
      await database.db.execute(sql`truncate table users, resources, bookings, rate_rules, webhook_events, outbox_messages, refresh_tokens restart identity cascade`)
    },
    async close() {
      await app.close()
      await loginLimiter.close()
      await registerLimiter.close()
      redis.disconnect()
      await database.pool.end()
    },
    async createUser(role: 'member' | 'staff' | 'admin' = 'member', email = `${role}@slotify.test`) {
      const passwordHash = await hashPassword(PASSWORD)
      const [user] = await database.db.insert(users).values({ email, name: role, role, passwordHash }).returning()
      return user!
    },
    async createResource(values: Partial<typeof resources.$inferInsert> = {}) {
      const [resource] = await database.db
        .insert(resources)
        .values({ name: 'Room A', baseHourlyRate: 30000, openMinute: 600, closeMinute: 1320, ...values })
        .returning()
      return resource!
    },
    /** login จริงผ่าน API แล้วคืน header ที่เบราว์เซอร์จะส่ง */
    async signIn(email: string) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/auth/login',
        headers: { origin: ORIGIN },
        payload: { email, password: PASSWORD },
      })
      if (res.statusCode !== 200) throw new Error(`login failed: ${res.body}`)
      const cookie = res.cookies[0]!
      return { origin: ORIGIN, cookie: `${cookie.name}=${cookie.value}` }
    },
  }
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>
