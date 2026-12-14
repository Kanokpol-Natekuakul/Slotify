import { z } from 'zod'

const schema = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().default(3001),
})

export const loadConfig = (env: NodeJS.ProcessEnv = process.env) => schema.parse(env)
