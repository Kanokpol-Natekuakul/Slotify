import { bangkokTime, formatBaht, formatMinute, MAX_PENDING_PER_MEMBER, resource } from '@slotify/shared'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Calendar } from '../../../../components/calendar'
import { SlotPicker } from '../../../../components/slot-picker'
import { apiGet, currentUser } from '../../../../lib/api'
import { myBookings, roomDay, typeInfo } from '../../../../lib/rooms'
import { dayLong, pickDate, today } from '../../../../lib/time'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ date?: string }>
}

export default async function ResourcePage({ params, searchParams }: Props) {
  const { id } = await params
  const date = pickDate((await searchParams).date)
  const [rooms, mine, user] = await Promise.all([apiGet('/api/resources', (data) => resource.array().parse(data)), myBookings(), currentUser()])
  const room = rooms.find((r) => r.id === id)
  if (!room) notFound()
  const day = await roomDay(room, date, mine)
  const now = Date.now()
  const unpaid = mine.filter((b) => b.status === 'PENDING' && Date.parse(b.dueAt) > now).length

  return (
    <>
      <Link href={`/resources?date=${date}`} className="mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" /> ห้องทั้งหมด
      </Link>
      <h1>{room.name}</h1>
      <p className="muted mb-4">
        {typeInfo[room.type].label}, {room.description}. เปิด {formatMinute(room.openMinute)} - {formatMinute(room.closeMinute)}, เริ่มต้น{' '}
        {formatBaht(room.baseHourlyRate)} ต่อชั่วโมง
      </p>
      {user?.role === 'member' && unpaid >= MAX_PENDING_PER_MEMBER && (
        <p className="mb-4 rounded-lg bg-warn-bg px-4 py-2 text-warn">
          คุณมีรายการรอชำระครบ {unpaid} รายการ <Link href="/bookings?tab=pending">ชำระหรือยกเลิก</Link>ก่อนจองเพิ่ม
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[65fr_35fr] lg:grid-rows-[auto_1fr]">
        <div className="space-y-3">
          <Calendar selected={date} min={today()} path={`/resources/${id}`} />
          <h2 className="m-0">{dayLong(date)}</h2>
        </div>
        <SlotPicker key={date} room={room} date={date} day={day} nowMinute={Math.floor((now - bangkokTime(date, 0).getTime()) / 60_000)} />
      </div>
    </>
  )
}
