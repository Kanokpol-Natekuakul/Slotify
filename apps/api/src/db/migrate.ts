import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { fileURLToPath } from 'node:url'
import { loadConfig } from '../config'
import { createDb } from './client'

export async function migrateDatabase(connectionString: string) {
  const { pool, db } = createDb(connectionString)
  try {
    await migrate(db, { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) })
  } finally {
    await pool.end()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await migrateDatabase(loadConfig().DATABASE_URL)
  console.log('migrations applied')
}
