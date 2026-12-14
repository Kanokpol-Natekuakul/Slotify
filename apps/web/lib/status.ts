import type { BookingStatus, Booking } from '@slotify/shared'

type Tone = 'ok' | 'warn' | 'info' | 'bad' | 'done'

export const toneClass: Record<Tone, string> = {
  ok: 'bg-ok-bg text-ok',
  warn: 'bg-warn-bg text-warn',
  info: 'bg-info-bg text-info',
  bad: 'bg-bad-bg text-bad',
  done: 'bg-done-bg text-done',
}

export const bookingStatusLabel: Record<BookingStatus, [string, Tone]> = {
  PENDING: ['รอชำระเงิน', 'warn'],
  CONFIRMED: ['ยืนยันแล้ว', 'ok'],
  CHECKED_IN: ['กำลังใช้งาน', 'info'],
  COMPLETED: ['ใช้เสร็จแล้ว', 'done'],
  CANCELLED: ['ยกเลิก', 'bad'],
  EXPIRED: ['หมดเวลาชำระ', 'done'],
  NO_SHOW: ['ไม่มาใช้', 'bad'],
}

export const invoiceStatusLabel: Record<Booking['invoice']['status'], [string, Tone]> = {
  UNPAID: ['ยังไม่ชำระ', 'warn'],
  PAID: ['ชำระแล้ว', 'ok'],
  VOID: ['ยกเลิกบิล', 'done'],
  REFUND_PENDING: ['รอคืนเงิน', 'info'],
  REFUNDED: ['คืนเงินแล้ว', 'done'],
  PARTIALLY_REFUNDED: ['คืนเงินบางส่วน', 'done'],
}
