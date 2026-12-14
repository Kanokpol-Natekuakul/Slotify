import { hashPassword } from '../auth/password'
import { loadConfig } from '../config'
import { createDb } from './client'
import { resources, users } from './schema'

// ข้อมูลตัวอย่างสำหรับเครื่อง dev รันซ้ำได้
if (process.env.NODE_ENV === 'production' && !process.env.SEED_PASSWORD) {
  throw new Error('set SEED_PASSWORD before seeding a production database')
}
const password = process.env.SEED_PASSWORD ?? 'slotify-dev-password'

const { pool, db } = createDb(loadConfig().DATABASE_URL)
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
    { name: 'ห้องประชุมเล็ก', description: '6 ที่นั่ง มีจอ', baseHourlyRate: 20000, bufferMinutes: 0, openMinute: 480, closeMinute: 1200 },
    { name: 'ห้องแล็บ 3D printer', description: 'เครื่องพิมพ์ 2 เครื่อง', baseHourlyRate: 15000, bufferMinutes: 60, openMinute: 540, closeMinute: 1080 },
  ])
  .onConflictDoNothing()

await pool.end()
console.log('seeded')
