import { z } from 'zod'
import { SLOT_MINUTES } from './booking'

export const rateKinds = ['MULTIPLIER', 'FIXED_RATE'] as const

const minute = z.number().int().min(0).max(1440).multipleOf(SLOT_MINUTES)
const money = z.number().int().min(0).max(100_000_000)

export const resourceInput = z
  .object({
    name: z.string().trim().min(1).max(100),
    description: z.string().max(500).default(''),
    baseHourlyRate: money,
    bufferMinutes: z.number().int().min(0).max(1440).default(0),
    openMinute: minute,
    closeMinute: minute,
    isActive: z.boolean().default(true),
    /** ไม่ส่งมาคือคงค่าเดิม */
    type: z.enum(['ROOM', 'MEETING', 'EQUIPMENT']).optional(),
  })
  .refine((r) => r.openMinute < r.closeMinute, { message: 'open must be before close', path: ['closeMinute'] })

export const rateRuleInput = z
  .object({
    resourceId: z.uuid().nullable(),
    name: z.string().trim().min(1).max(100),
    daysOfWeek: z.number().int().min(0).max(6).array().min(1),
    startMinute: minute,
    endMinute: minute,
    kind: z.enum(rateKinds),
    value: money,
    priority: z.number().int().min(0).max(1000).default(0),
  })
  .refine((r) => r.startMinute < r.endMinute, { message: 'start must be before end', path: ['endMinute'] })

export const rateRule = z.object({
  id: z.uuid(),
  resourceId: z.uuid().nullable(),
  name: z.string(),
  daysOfWeek: z.number().array(),
  startMinute: z.number(),
  endMinute: z.number(),
  kind: z.enum(rateKinds),
  value: z.number(),
  priority: z.number(),
})
export type RateRule = z.infer<typeof rateRule>

export const adminResource = z.object({
  id: z.uuid(),
  name: z.string(),
  description: z.string(),
  baseHourlyRate: z.number(),
  bufferMinutes: z.number(),
  openMinute: z.number(),
  closeMinute: z.number(),
  isActive: z.boolean(),
  type: z.enum(['ROOM', 'MEETING', 'EQUIPMENT']),
  photoVersion: z.number().nullable(),
})
export type AdminResource = z.infer<typeof adminResource>

export const quote = z.object({
  total: z.number(),
  lines: z.object({ startsAt: z.string(), endsAt: z.string(), hourlyRate: z.number(), amount: z.number(), label: z.string() }).array(),
})
export type Quote = z.infer<typeof quote>
