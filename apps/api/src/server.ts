import { buildApp } from './app'
import { loadConfig } from './config'
import { createDb } from './db/client'

const config = loadConfig()
const database = createDb(config.DATABASE_URL)
const app = buildApp(database, { logger: true })

await app.listen({ host: '127.0.0.1', port: config.PORT })
