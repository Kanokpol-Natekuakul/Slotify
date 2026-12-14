import { z } from 'zod'

// ค่าเหล่านี้อยู่ใน repo สาธารณะ ใครก็เห็น
const DEV_SECRETS = {
  JWT_SECRET: 'dev-jwt-secret-not-for-production-use',
  PAYMENT_WEBHOOK_SECRET: 'dev-webhook-secret-not-for-production',
}

const schema = z.object({
  DATABASE_URL: z.url(),
  /** ตัวนับการ login ผิด */
  REDIS_URL: z.url().default('redis://127.0.0.1:6379'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().default(3001),
  /** origin ของเว็บที่ยอมให้ส่งคำสั่งเปลี่ยนข้อมูล คั่นด้วย comma */
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((value) => value.split(',').map((origin) => origin.trim())),
  COOKIE_SECURE: z.stringbool().default(false),
  JWT_SECRET: z.string().min(32).default(DEV_SECRETS.JWT_SECRET),
  /** ไม่ตั้งค่าคือพิมพ์แจ้งเตือนออก log */
  DISCORD_WEBHOOK_URL: z.union([z.url(), z.literal('').transform(() => undefined)]).optional(),
  /** ตอนนี้มีแค่ mock ซึ่งให้ผู้ใช้กดจ่ายเองได้ ห้ามใช้กับเงินจริง */
  PAYMENT_PROVIDER: z.enum(['mock']).default('mock'),
  PAYMENT_WEBHOOK_SECRET: z.string().min(16).default(DEV_SECRETS.PAYMENT_WEBHOOK_SECRET),
  /** สร้างและอัปเดตตารางก่อนเริ่มรับ request สำหรับ host ที่ไม่มีขั้น deploy แยก */
  MIGRATE_ON_START: z.stringbool().default(false),
  /** ให้ API รันงานเบื้องหลังเอง สำหรับ host ที่ไม่มี worker แยก */
  RUN_JOBS: z.stringbool().default(false),
  JOB_INTERVAL_SECONDS: z.coerce.number().int().min(1).default(10),
})

export type Config = z.infer<typeof schema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const config = schema.parse(env)
  // COOKIE_SECURE หรือ RENDER แปลว่าเปิดให้คนอื่นใช้จริง ห้ามใช้ค่า dev
  if (config.COOKIE_SECURE || env.RENDER) {
    for (const [name, value] of Object.entries(DEV_SECRETS)) {
      if (config[name as keyof typeof DEV_SECRETS] === value) throw new Error(`set ${name} before deploying`)
    }
    if (!env.WEB_ORIGIN) throw new Error('set WEB_ORIGIN before deploying')
  }
  return config
}
