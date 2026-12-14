import { z } from 'zod'

export const bookingStatuses = ['PENDING', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW'] as const
export const invoiceStatuses = ['UNPAID', 'PAID', 'VOID', 'REFUND_PENDING', 'REFUNDED', 'PARTIALLY_REFUNDED'] as const

export const SLOT_MINUTES = 30

export const bookingStatus = z.enum(bookingStatuses)
export type BookingStatus = z.infer<typeof bookingStatus>

export const priceLine = z.object({
  startsAt: z.string(),
  endsAt: z.string(),
  hourlyRate: z.number().int(),
  amount: z.number().int(),
  /** ชื่อกฎราคาที่ใช้ หรือ "ราคาปกติ" */
  label: z.string(),
})
export type PriceLine = z.infer<typeof priceLine>

export const rescheduleRequest = z.object({ startsAt: z.iso.datetime({ offset: true }), endsAt: z.iso.datetime({ offset: true }) })

export const createBookingRequest = z.object({
  resourceId: z.uuid(),
  startsAt: z.iso.datetime({ offset: true }),
  endsAt: z.iso.datetime({ offset: true }),
})

export const booking = z.object({
  id: z.uuid(),
  resourceId: z.uuid(),
  resourceName: z.string(),
  startsAt: z.string(),
  endsAt: z.string(),
  dueAt: z.string(),
  status: bookingStatus,
  invoice: z.object({
    total: z.number().int(),
    penalty: z.number().int(),
    status: z.enum(invoiceStatuses),
    lines: priceLine.array(),
  }),
})
export type Booking = z.infer<typeof booking>

export const bookingEvent = z.object({
  fromStatus: bookingStatus.nullable(),
  toStatus: bookingStatus,
  reason: z.string(),
  /** ใครเป็นคนทำ โดยไม่บอก id */
  by: z.enum(['you', 'staff', 'system']),
  at: z.string(),
})
export type BookingEvent = z.infer<typeof bookingEvent>

export const busyRange = z.object({ startsAt: z.string(), blockedUntil: z.string() })
export type BusyRange = z.infer<typeof busyRange>

export const revenueDay = z.object({ date: z.string(), charged: z.number(), refunded: z.number(), net: z.number() })
export type RevenueDay = z.infer<typeof revenueDay>
