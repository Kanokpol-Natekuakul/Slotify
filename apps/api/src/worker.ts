import { setTimeout as sleep } from 'node:timers/promises'
import { systemClock } from './clock'
import { loadConfig } from './config'
import { createDb } from './db/client'
import { tick } from './jobs/tick'
import { createNotifier } from './notify/notifier'
import { mockProvider } from './payments/provider'

const config = loadConfig()
const database = createDb(config.DATABASE_URL)
const deps = { ...database, config, clock: systemClock, payments: mockProvider, notifier: createNotifier(config.DISCORD_WEBHOOK_URL) }
const stop = new AbortController()
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => stop.abort())

console.log('worker started')
// รอบใหม่เริ่มหลังรอบก่อนจบ จะได้ไม่ซ้อนกัน
while (!stop.signal.aborted) {
  await tick(deps).catch((error: unknown) => console.error('tick failed', error))
  await sleep(10_000, undefined, { signal: stop.signal }).catch(() => {})
}
await database.pool.end()
