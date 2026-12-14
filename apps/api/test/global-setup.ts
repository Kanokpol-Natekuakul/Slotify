import pg from 'pg'
import { migrateDatabase } from '../src/db/migrate'
import { testDatabaseUrl } from './env'

export default async function setup() {
  const url = testDatabaseUrl()
  const name = new URL(url).pathname.slice(1)
  const admin = new pg.Client({ connectionString: process.env.DATABASE_URL })
  await admin.connect()
  const existing = await admin.query('select 1 from pg_database where datname = $1', [name])
  if (existing.rowCount === 0) await admin.query(`create database "${name}"`)
  await admin.end()
  await migrateDatabase(url)
}
