import { z } from 'zod'
import { booking, bookingStatus, invoiceStatuses } from './booking'

export const customer = z.object({ name: z.string(), email: z.string() })

/** การจองในมุมของร้าน มีชื่อคนจองด้วย */
export const staffBooking = booking.extend({ customer })
export type StaffBooking = z.infer<typeof staffBooking>

export const adminInvoice = z.object({
  bookingId: z.uuid(),
  customer,
  resourceName: z.string(),
  startsAt: z.string(),
  bookingStatus,
  total: z.number(),
  penalty: z.number(),
  status: z.enum(invoiceStatuses),
  transactions: z
    .object({ type: z.enum(['CHARGE', 'REFUND']), amount: z.number(), externalTxId: z.string(), at: z.string(), payload: z.unknown() })
    .array(),
})
export type AdminInvoice = z.infer<typeof adminInvoice>

export const adminUser = z.object({
  id: z.uuid(),
  email: z.string(),
  name: z.string(),
  role: z.enum(['member', 'staff', 'admin']),
  createdAt: z.string(),
})
export type AdminUser = z.infer<typeof adminUser>

export const roleInput = adminUser.pick({ role: true })
