import type { Clock } from './clock'
import type { Config } from './config'
import type { Database, Db } from './db/client'

export interface AppDeps {
  db: Db
  pool: Database['pool']
  config: Config
  clock: Clock
}
