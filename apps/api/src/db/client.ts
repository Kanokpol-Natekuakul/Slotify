import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import * as schema from './schema'

export function createDb(connectionString: string) {
  const pool = new pg.Pool({ connectionString, max: 20, connectionTimeoutMillis: 10_000 })
  // connection ที่ว่างอยู่อาจหลุด ถ้าไม่ดัก process จะล้ม
  pool.on('error', (error) => console.error('postgres pool error', error))
  return { pool, db: drizzle(pool, { schema }) }
}

export type Database = ReturnType<typeof createDb>
export type Db = Database['db']
