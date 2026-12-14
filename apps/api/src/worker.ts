import { systemClock } from './clock'
import { loadConfig } from './config'
import { createDb } from './db/client'
import { runJobs } from './jobs/loop'
import { createNotifier } from './notify/notifier'
import { mockProvider } from './payments/provider'

const config = loadConfig()
const database = createDb(config.DATABASE_URL)
const deps = { ...database, config, clock: systemClock, payments: mockProvider, notifier: createNotifier(config.DISCORD_WEBHOOK_URL) }
const stop = new AbortController()
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stop.abort())

console.log('worker started')
await runJobs(deps, config.JOB_INTERVAL_SECONDS * 1000, stop.signal)
await database.pool.end()
