import { buildApp } from './app'
import { systemClock } from './clock'
import { loadConfig } from './config'
import { createDb } from './db/client'
import { mockProvider } from './payments/provider'

const config = loadConfig()
const app = await buildApp({ ...createDb(config.DATABASE_URL), config, clock: systemClock, payments: mockProvider }, { logger: true })

await app.listen({ host: config.HOST, port: config.PORT })
