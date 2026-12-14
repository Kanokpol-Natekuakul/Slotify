import { z } from 'zod'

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
  JWT_SECRET: z.string().min(32).default('dev-jwt-secret-not-for-production-use'),
  /** ไม่ตั้งค่าคือพิมพ์แจ้งเตือนออก log */
  DISCORD_WEBHOOK_URL: z.union([z.url(), z.literal('').transform(() => undefined)]).optional(),
  /** ตอนนี้มีแค่ mock ซึ่งให้ผู้ใช้กดจ่ายเองได้ ห้ามใช้กับเงินจริง */
  PAYMENT_PROVIDER: z.enum(['mock']).default('mock'),
  PAYMENT_WEBHOOK_SECRET: z.string().min(16).default('dev-webhook-secret-not-for-production'),
})

export type Config = z.infer<typeof schema>

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => schema.parse(env)
