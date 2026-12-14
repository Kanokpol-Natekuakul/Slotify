import { sql } from 'drizzle-orm'
import { hashPassword } from '../auth/password'
import { loadConfig } from '../config'
import { createDb } from './client'
import { rateRules, resources, users } from './schema'

// ข้อมูลตัวอย่างสำหรับเครื่อง dev รันซ้ำได้
const databaseUrl = loadConfig().DATABASE_URL
// รหัส dev อยู่ใน README ห้ามไปโผล่ในฐานข้อมูลที่คนอื่นเข้าถึงได้
const local = ['localhost', '127.0.0.1', '[::1]', 'db'].includes(new URL(databaseUrl).hostname)
if (!local && !process.env.SEED_PASSWORD) {
  throw new Error('set SEED_PASSWORD before seeding a database that is not on this machine')
}
const password = process.env.SEED_PASSWORD ?? 'slotify-dev-password'

const { pool, db } = createDb(databaseUrl)
const passwordHash = await hashPassword(password)

await db
  .insert(users)
  .values(
    (['admin', 'staff', 'member'] as const).map((role) => ({
      email: `${role}@slotify.test`,
      name: role,
      role,
      passwordHash,
    })),
  )
  .onConflictDoNothing()

await db
  .insert(resources)
  .values([
    { name: 'ห้องซ้อมดนตรี A', description: 'กลองชุดและแอมป์ 2 ตัว', baseHourlyRate: 35000, bufferMinutes: 30, openMinute: 600, closeMinute: 1320 },
    { name: 'ห้องประชุมเล็ก', type: 'MEETING', description: '6 ที่นั่ง มีจอ', baseHourlyRate: 20000, bufferMinutes: 0, openMinute: 480, closeMinute: 1200 },
    { name: 'ห้องแล็บ 3D printer', type: 'EQUIPMENT', description: 'เครื่องพิมพ์ 2 เครื่อง', baseHourlyRate: 15000, bufferMinutes: 60, openMinute: 540, closeMinute: 1080 },
  ])
  // รันซ้ำบนฐานข้อมูลเดิมต้องเติมประเภทให้ห้องตัวอย่างด้วย
  .onConflictDoUpdate({ target: resources.name, set: { type: sql`excluded.type` } })

if ((await db.select().from(rateRules).limit(1)).length === 0) {
  await db.insert(rateRules).values([
    { resourceId: null, name: 'ช่วงเย็น', daysOfWeek: [1, 2, 3, 4, 5], startMinute: 1080, endMinute: 1440, kind: 'MULTIPLIER', value: 150 },
    { resourceId: null, name: 'เสาร์อาทิตย์', daysOfWeek: [0, 6], startMinute: 0, endMinute: 1440, kind: 'MULTIPLIER', value: 125 },
  ])
}

await pool.end()
console.log('seeded')
