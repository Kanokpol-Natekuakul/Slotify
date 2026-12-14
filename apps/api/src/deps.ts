import type { Clock } from './clock'
import type { Config } from './config'
import type { Database, Db } from './db/client'
import type { Notifier } from './notify/notifier'
import type { PaymentProvider } from './payments/provider'

export interface AppDeps {
  db: Db
  pool: Database['pool']
  config: Config
  clock: Clock
  payments: PaymentProvider
  notifier: Notifier
}
