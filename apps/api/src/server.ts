import { buildApp } from './app'
import { createRedisLimiter, REGISTER_LIMIT } from './auth/rate-limit'
import { systemClock } from './clock'
import { loadConfig } from './config'
import { createDb } from './db/client'
import { migrateDatabase } from './db/migrate'
import { runJobs } from './jobs/loop'
import { createNotifier } from './notify/notifier'
import { mockProvider } from './payments/provider'

const config = loadConfig()
if (config.MIGRATE_ON_START) await migrateDatabase(config.DATABASE_URL)

const database = createDb(config.DATABASE_URL)
const deps = { ...database, config, clock: systemClock, payments: mockProvider, notifier: createNotifier(config.DISCORD_WEBHOOK_URL), loginLimiter: createRedisLimiter(config.REDIS_URL), registerLimiter: createRedisLimiter(config.REDIS_URL, REGISTER_LIMIT) }
const app = await buildApp(deps, { logger: true })
await app.listen({ host: config.HOST, port: config.PORT })

// host ฟรีไม่มี worker แยก จึงให้ API รันงานเบื้องหลังเองได้
const stop = new AbortController()
let jobs: Promise<void> | undefined
if (config.RUN_JOBS) {
  app.log.info(`running jobs every ${config.JOB_INTERVAL_SECONDS}s`)
  jobs = runJobs(deps, config.JOB_INTERVAL_SECONDS * 1000, stop.signal)
}

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    stop.abort()
    await app.close()
    await jobs
    await database.pool.end()
    await Promise.all([deps.loginLimiter.close(), deps.registerLimiter.close()])
    process.exit(0)
  })
}
