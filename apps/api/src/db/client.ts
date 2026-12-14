import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'

export function createDb(connectionString: string) {
  const pool = new pg.Pool({ connectionString, connectionTimeoutMillis: 3000 })
  // connection ที่ว่างอยู่อาจหลุด ถ้าไม่ดัก process จะล้ม
  pool.on('error', (error) => console.error('postgres pool error', error))
  return { pool, db: drizzle(pool) }
}

export type Database = ReturnType<typeof createDb>
