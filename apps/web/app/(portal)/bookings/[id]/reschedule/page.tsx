import { bangkokDate, bangkokTime, booking, resource } from '@slotify/shared'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Calendar } from '../../../../../components/calendar'
import { SlotPicker } from '../../../../../components/slot-picker'
import { apiGet } from '../../../../../lib/api'
import { myBookings, roomDay } from '../../../../../lib/rooms'
import { dayLong, dayShort, minuteOn, pickDate, span, today } from '../../../../../lib/time'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ date?: string }>
}

export default async function ReschedulePage({ params, searchParams }: Props) {
  const { id } = await params
  const [found, rooms, mine] = await Promise.all([
    apiGet(`/api/bookings/${id}`, (d) => booking.parse(d)),
    apiGet('/api/resources', (d) => resource.array().parse(d)),
    myBookings(),
  ])
  const room = rooms.find((r) => r.id === found.resourceId)
  if (!room) notFound()
  const date = pickDate((await searchParams).date ?? bangkokDate(new Date(found.startsAt)))
  const day = await roomDay(room, date, mine)
  // ช่วงของการจองนี้เองต้องนับว่าว่าง จะได้เลื่อนไปทับบางส่วนได้
  const own = minuteOn(date, found.startsAt)
  const others = { ...day, taken: day.taken.filter((t) => t.from !== own) }

  return (
    <>
      <Link href={`/bookings/${id}`} className="mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" /> กลับไปที่การจอง
      </Link>
      <h1>เลื่อนเวลา {room.name}</h1>
      <p className="muted tabular mb-4">
        เวลาเดิม {dayShort(found.startsAt)} {span(found.startsAt, found.endsAt)}
      </p>
      <div className="grid gap-6 lg:grid-cols-[65fr_35fr] lg:grid-rows-[auto_1fr]">
        <div className="space-y-3">
          <Calendar selected={date} min={today()} path={`/bookings/${id}/reschedule`} />
          <h2 className="m-0">{dayLong(date)}</h2>
        </div>
        <SlotPicker
          key={date}
          room={room}
          date={date}
          day={others}
          signedIn
          moving={{ bookingId: id, total: found.invoice.total, paid: found.invoice.status === 'PAID' }}
          nowMinute={Math.floor((Date.now() - bangkokTime(date, 0).getTime()) / 60_000)}
        />
      </div>
    </>
  )
}
