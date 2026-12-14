import { bangkokDate, bangkokMinuteOfDay, bangkokTime, formatMinute } from '@slotify/shared'

const thai = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('th-TH', { ...options, timeZone: 'Asia/Bangkok' })
const longDay = thai({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const shortDay = thai({ weekday: 'short', day: 'numeric', month: 'short' })

export const today = () => bangkokDate(new Date(Date.now()))
export const clock = (iso: string) => formatMinute(bangkokMinuteOfDay(new Date(iso)))
export const span = (from: string, to: string) => `${clock(from)} - ${clock(to)}`
export const dayLong = (date: string) => longDay.format(bangkokTime(date, 720))
export const dayShort = (iso: string) => shortDay.format(new Date(iso))
export const minuteOn = (date: string, iso: string) => Math.round((Date.parse(iso) - bangkokTime(date, 0).getTime()) / 60_000)

/** วันที่จาก URL ถ้าไม่มีหรือไม่ใช่วันที่จริงให้ใช้วันนี้ */
export function pickDate(requested: string | undefined) {
  if (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested))) return requested
  return today()
}
