import { buildApp } from './app'
import { createRedisLimiter, REGISTER_LIMIT } from './auth/rate-limit'
import { systemClock } from './clock'
import { loadConfig } from './config'
import { createDb } from './db/client'
import { createNotifier } from './notify/notifier'
import { mockProvider } from './payments/provider'

const config = loadConfig()
const app = await buildApp({ ...createDb(config.DATABASE_URL), config, clock: systemClock, payments: mockProvider, notifier: createNotifier(config.DISCORD_WEBHOOK_URL), loginLimiter: createRedisLimiter(config.REDIS_URL), registerLimiter: createRedisLimiter(config.REDIS_URL, REGISTER_LIMIT) }, { logger: true })

await app.listen({ host: config.HOST, port: config.PORT })
