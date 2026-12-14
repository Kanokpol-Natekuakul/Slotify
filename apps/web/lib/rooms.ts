import { booking, busyRange, canBook, priceLine, SLOT_MINUTES, type Resource, type ResourceType } from '@slotify/shared'
import { DoorOpen, Printer, Users, type LucideIcon } from 'lucide-react'
import { apiGet, currentUser } from './api'
import { minuteOn } from './time'

export const typeInfo: Record<ResourceType, { label: string; icon: LucideIcon }> = {
  ROOM: { label: 'ห้องกิจกรรม', icon: DoorOpen },
  MEETING: { label: 'ห้องประชุม', icon: Users },
  EQUIPMENT: { label: 'อุปกรณ์', icon: Printer },
}

export interface RoomDay {
  taken: { from: number; to: number; own?: { until: number; waiting: boolean } }[]
  prices: { from: number; to: number; hourlyRate: number; label: string }[]
}

/** ผู้เยี่ยมชมที่ยังไม่ login ไม่มีการจองของตัวเอง */
export async function myBookings() {
  if (!(await currentUser())) return []
  return apiGet('/api/bookings', (data) => booking.array().parse(data))
}

export async function roomDay(room: Resource, date: string, mine: Awaited<ReturnType<typeof myBookings>>): Promise<RoomDay> {
  const [busy, prices] = await Promise.all([
    apiGet(`/api/resources/${room.id}/busy?date=${date}`, (data) => busyRange.array().parse(data)),
    apiGet(`/api/resources/${room.id}/prices?date=${date}`, (data) => priceLine.array().parse(data)),
  ])
  return {
    taken: busy.map((b) => {
      // API บอกแค่ว่าไม่ว่าง สถานะรู้เฉพาะของตัวเอง
      const own = mine.find((m) => m.resourceId === room.id && m.startsAt === b.startsAt && !['CANCELLED', 'EXPIRED', 'NO_SHOW'].includes(m.status))
      return {
        from: minuteOn(date, b.startsAt),
        to: minuteOn(date, b.blockedUntil),
        own: own && { until: minuteOn(date, own.endsAt), waiting: own.status === 'PENDING' },
      }
    }),
    prices: prices.map((p) => ({ from: minuteOn(date, p.startsAt), to: minuteOn(date, p.endsAt), hourlyRate: p.hourlyRate, label: p.label })),
  }
}

/** ป้ายสถานะบนการ์ด วันนี้ตอบว่าตอนนี้ว่างไหม วันอื่นตอบว่ายังมีช่องให้จองไหม */
export function availability(room: Resource, day: RoomDay, nowMinute: number): { text: string; free: boolean } {
  const isToday = nowMinute >= 0 && nowMinute < 1440
  if (isToday) {
    if (nowMinute < room.openMinute || nowMinute >= room.closeMinute) return { text: 'ปิดอยู่ตอนนี้', free: false }
    const busy = day.taken.some((t) => nowMinute >= t.from && nowMinute < t.to)
    return busy ? { text: 'ไม่ว่างตอนนี้', free: false } : { text: 'ว่างตอนนี้', free: true }
  }
  for (let m = room.openMinute; m < room.closeMinute; m += SLOT_MINUTES) {
    if (canBook(m, m + SLOT_MINUTES, room, day.taken, nowMinute)) return { text: 'มีช่วงว่าง', free: true }
  }
  return { text: 'ไม่มีช่วงว่าง', free: false }
}
