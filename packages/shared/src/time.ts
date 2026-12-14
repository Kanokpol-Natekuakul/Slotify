// ไทยไม่มี daylight saving จึงใช้ offset คงที่ +07:00 ได้
const OFFSET_MS = 7 * 60 * 60 * 1000

/** วันที่แบบ YYYY-MM-DD ตามเวลาไทย */
export const bangkokDate = (at: Date) => new Date(at.getTime() + OFFSET_MS).toISOString().slice(0, 10)

/** เวลาของนาทีที่ n หลังเที่ยงคืนของวันนั้น (เวลาไทย) */
export const bangkokTime = (date: string, minute: number) =>
  new Date(new Date(`${date}T00:00:00+07:00`).getTime() + minute * 60_000)

export const bangkokMinuteOfDay = (at: Date) =>
  Math.round((at.getTime() - bangkokTime(bangkokDate(at), 0).getTime()) / 60_000)

/** 0 คือวันอาทิตย์ */
export const bangkokDayOfWeek = (at: Date) => new Date(`${bangkokDate(at)}T00:00:00Z`).getUTCDay()

export const formatDateTime = (value: string | Date) =>
  new Intl.DateTimeFormat('th-TH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Bangkok' }).format(new Date(value))
