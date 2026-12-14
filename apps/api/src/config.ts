import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.url(),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().default(3001),
  /** origin ของเว็บที่ยอมให้ส่งคำสั่งเปลี่ยนข้อมูล คั่นด้วย comma */
  WEB_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((value) => value.split(',').map((origin) => origin.trim())),
  COOKIE_SECURE: z.stringbool().default(false),
})

export type Config = z.infer<typeof schema>

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => schema.parse(env)
