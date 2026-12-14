import { bookingStatuses, invoiceStatuses, rateKinds, resourceTypes, type PriceLine } from '@slotify/shared'
import { sql } from 'drizzle-orm'
import {
  customType, boolean, check, integer, jsonb, pgEnum, pgTable, primaryKey, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core'

const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' })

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

export const resourceKind = pgEnum('resource_type', resourceTypes)

export const resources = pgTable(
  'resources',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull().unique(),
    description: text('description').notNull().default(''),
    type: resourceKind('type').notNull().default('ROOM'),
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

/** แยกตาราง query รายการห้องจะได้ไม่ดึงตัวรูปมาด้วย เก็บในฐานข้อมูลเพราะ host ฟรีไม่เก็บไฟล์บนดิสก์ */
export const resourcePhotos = pgTable('resource_photos', {
  resourceId: uuid('resource_id')
    .primaryKey()
    .references(() => resources.id, { onDelete: 'cascade' }),
  contentType: text('content_type').notNull(),
  bytes: bytea('bytes').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull(),
})

export const bookingStatus = pgEnum('booking_status', bookingStatuses)
export const invoiceStatus = pgEnum('invoice_status', invoiceStatuses)

const tz = (name: string) => timestamp(name, { withTimezone: true })

// exclusion constraint กันจองซ้อนอยู่ใน migration แบบ SQL เพราะ drizzle ยังเขียนไม่ได้
export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    startsAt: tz('starts_at').notNull(),
    endsAt: tz('ends_at').notNull(),
    /** ends_at บวก buffer ณ เวลาที่จอง */
    blockedUntil: tz('blocked_until').notNull(),
    /** PENDING ต้องจ่ายก่อนเวลานี้ */
    dueAt: tz('due_at').notNull(),
    status: bookingStatus('status').notNull().default('PENDING'),
    createdAt,
  },
  (t) => [check('bookings_time_order', sql`${t.startsAt} < ${t.endsAt} and ${t.endsAt} <= ${t.blockedUntil}`)],
)

export const invoices = pgTable('invoices', {
  id: uuid('id').primaryKey().defaultRandom(),
  bookingId: uuid('booking_id')
    .notNull()
    .unique()
    .references(() => bookings.id),
  /** ราคา ณ เวลาจอง แก้กฎราคาภายหลังบิลเก่าไม่เปลี่ยน */
  lines: jsonb('lines').$type<PriceLine[]>().notNull(),
  subtotal: integer('subtotal').notNull(),
  discount: integer('discount').notNull().default(0),
  penalty: integer('penalty').notNull().default(0),
  total: integer('total').notNull(),
  status: invoiceStatus('status').notNull().default('UNPAID'),
  createdAt,
})

export const bookingAuditLogs = pgTable('booking_audit_logs', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  bookingId: uuid('booking_id')
    .notNull()
    .references(() => bookings.id, { onDelete: 'cascade' }),
  fromStatus: bookingStatus('from_status'),
  toStatus: bookingStatus('to_status').notNull(),
  /** null คือระบบทำเอง */
  actorId: uuid('actor_id').references(() => users.id),
  reason: text('reason').notNull(),
  createdAt,
})

export const rateKind = pgEnum('rate_kind', rateKinds)

export const rateRules = pgTable(
  'rate_rules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** null คือใช้กับทุกห้อง */
    resourceId: uuid('resource_id').references(() => resources.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    /** 0 คือวันอาทิตย์ */
    daysOfWeek: integer('days_of_week').array().notNull(),
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    kind: rateKind('kind').notNull(),
    /** MULTIPLIER: เปอร์เซ็นต์ของราคาปกติ (150 = 1.5 เท่า), FIXED_RATE: สตางค์ต่อชั่วโมง */
    value: integer('value').notNull(),
    priority: integer('priority').notNull().default(0),
    createdAt,
  },
  (t) => [
    check('rate_rules_window', sql`${t.startMinute} >= 0 and ${t.startMinute} < ${t.endMinute} and ${t.endMinute} <= 1440`),
    check('rate_rules_value', sql`${t.value} >= 0`),
  ],
)

export const paymentType = pgEnum('payment_type', ['CHARGE', 'REFUND'])

export const paymentTransactions = pgTable(
  'payment_transactions',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    provider: text('provider').notNull(),
    externalTxId: text('external_tx_id').notNull(),
    type: paymentType('type').notNull(),
    amount: integer('amount').notNull(),
    rawPayload: jsonb('raw_payload').notNull(),
    createdAt,
  },
  (t) => [unique('payment_transactions_external').on(t.provider, t.externalTxId, t.type)],
)

/** event ที่รับมาแล้ว provider ส่งซ้ำได้เสมอ */
export const webhookEvents = pgTable(
  'webhook_events',
  {
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    createdAt,
  },
  (t) => [primaryKey({ columns: [t.provider, t.eventId] })],
)

/** งานที่ต้องทำกับระบบภายนอก เขียนพร้อมการเปลี่ยนข้อมูลใน transaction เดียว แล้ว worker ทำทีหลัง */
export const outboxMessages = pgTable('outbox_messages', {
  id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
  type: text('type').notNull(),
  payload: jsonb('payload').notNull(),
  /** กันการสร้างงานเดิมซ้ำ เช่น การแจ้งเตือนก่อนถึงเวลา */
  dedupeKey: text('dedupe_key').unique(),
  availableAt: tz('available_at').notNull().defaultNow(),
  attempts: integer('attempts').notNull().default(0),
  processedAt: tz('processed_at'),
  lastError: text('last_error'),
  createdAt,
})

export const refreshTokens = pgTable('refresh_tokens', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  /** token ที่หมุนต่อกันจากการ login ครั้งเดียว ใช้เพิกถอนยกชุด */
  familyId: uuid('family_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: tz('expires_at').notNull(),
  usedAt: tz('used_at'),
  revokedAt: tz('revoked_at'),
  createdAt,
})
