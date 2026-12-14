import { bangkokDate, bangkokTime, booking, busyRange, priceLine, resource, type Resource } from '@slotify/shared'
import Link from 'next/link'
import { apiGet, currentUser } from '../lib/api'
import { DayBoard, type RoomDay } from './day-board'

/** วันที่จาก URL ถ้าไม่มีหรือไม่ใช่วันที่จริงให้ใช้วันนี้ */
export function pickDate(requested: string | undefined) {
  if (requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) && !Number.isNaN(Date.parse(requested))) return requested
  return bangkokDate(new Date(Date.now()))
}

const minuteOn = (date: string, iso: string) => Math.round((Date.parse(iso) - bangkokTime(date, 0).getTime()) / 60_000)
const shift = (date: string, days: number) => bangkokDate(bangkokTime(date, days * 1440))

export async function Schedule({ rooms, date, path }: { rooms: Resource[]; date: string; path: string }) {
  const now = Date.now()
  const [mine, user] = await Promise.all([apiGet('/api/bookings', (data) => booking.array().parse(data)), currentUser()])
  const unpaid = mine.filter((b) => b.status === 'PENDING' && Date.parse(b.dueAt) > now)

  const days: RoomDay[] = await Promise.all(
    rooms.map(async (room) => {
      const [busy, prices] = await Promise.all([
        apiGet(`/api/resources/${room.id}/busy?date=${date}`, (data) => busyRange.array().parse(data)),
        apiGet(`/api/resources/${room.id}/prices?date=${date}`, (data) => priceLine.array().parse(data)),
      ])
      return {
        room: resource.parse(room),
        taken: busy.map((b) => {
          // API บอกแค่ว่าไม่ว่าง สถานะรู้เฉพาะของตัวเอง
          const own = mine.find((m) => m.resourceId === room.id && m.startsAt === b.startsAt && m.status !== 'CANCELLED' && m.status !== 'EXPIRED' && m.status !== 'NO_SHOW')
          return {
            from: minuteOn(date, b.startsAt),
            to: minuteOn(date, b.blockedUntil),
            own: own && { until: minuteOn(date, own.endsAt), waiting: own.status === 'PENDING', id: own.id },
          }
        }),
        prices: prices.map((p) => ({ from: minuteOn(date, p.startsAt), to: minuteOn(date, p.endsAt), hourlyRate: p.hourlyRate, label: p.label })),
      }
    }),
  )

  const heading = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Bangkok' }).format(bangkokTime(date, 720))

  return (
    <>
      <div className="daybar">
        <h2>{heading}</h2>
        <form method="get" action={path}>
          <Link className="button" href={`${path}?date=${shift(date, -1)}`}>
            วันก่อน
          </Link>
          <input type="date" name="date" defaultValue={date} key={date} aria-label="วันที่" />
          <button>ดู</button>
          <Link className="button" href={`${path}?date=${shift(date, 1)}`}>
            วันถัดไป
          </Link>
        </form>
      </div>
      {user?.role === 'member' && unpaid.length >= 3 && (
        <p className="notice">
          คุณมีรายการรอจ่ายครบ {unpaid.length} รายการ <Link href="/bookings">จ่ายหรือยกเลิก</Link>ก่อนจองเพิ่ม
        </p>
      )}
      <DayBoard key={date} date={date} nowMinute={Math.floor((now - bangkokTime(date, 0).getTime()) / 60_000)} days={days} />
    </>
  )
}
