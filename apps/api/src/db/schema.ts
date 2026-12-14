import { sql } from 'drizzle-orm'
import { boolean, check, integer, pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

const createdAt = timestamp('created_at', { withTimezone: true }).notNull().defaultNow()

export const userRole = pgEnum('user_role', ['member', 'staff', 'admin'])

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: userRole('role').notNull().default('member'),
  createdAt,
})

export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  // เก็บเฉพาะ hash ถ้าฐานข้อมูลหลุด token จริงจะไม่หลุดด้วย
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdAt,
})

export const resources = pgTable(
  'resources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull().unique(),
    description: text('description').notNull().default(''),
    /** หน่วยสตางค์ */
    baseHourlyRate: integer('base_hourly_rate').notNull(),
    bufferMinutes: integer('buffer_minutes').notNull().default(0),
    /** นาทีนับจากเที่ยงคืน เวลาไทย */
    openMinute: integer('open_minute').notNull(),
    closeMinute: integer('close_minute').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt,
  },
  (t) => [
    check('resources_rate_positive', sql`${t.baseHourlyRate} >= 0`),
    check('resources_buffer_positive', sql`${t.bufferMinutes} >= 0`),
    check('resources_hours_valid', sql`${t.openMinute} >= 0 and ${t.openMinute} < ${t.closeMinute} and ${t.closeMinute} <= 1440`),
  ],
)
