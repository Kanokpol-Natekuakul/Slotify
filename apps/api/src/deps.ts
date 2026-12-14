import type { RateLimiter } from './auth/rate-limit'
import type { Clock } from './clock'
import type { Config } from './config'
import type { Database, Db } from './db/client'
import type { Notifier } from './notify/notifier'
import type { PaymentProvider } from './payments/provider'

/** สิ่งที่งานเบื้องหลังใช้ worker ไม่ต้องต่อ Redis */
export interface JobDeps {
  db: Db
  pool: Database['pool']
  config: Config
  clock: Clock
  payments: PaymentProvider
  notifier: Notifier
}

export interface AppDeps extends JobDeps {
  loginLimiter: RateLimiter
  registerLimiter: RateLimiter
}
