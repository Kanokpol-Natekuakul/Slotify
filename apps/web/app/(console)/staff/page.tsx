import { bangkokTime, resource, staffBooking } from '@slotify/shared'
import { DayNav } from '../../../components/day-nav'
import { apiGet, currentUser } from '../../../lib/api'
import { dayLong, pickDate } from '../../../lib/time'
import { Timeline } from './timeline'

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const date = pickDate((await searchParams).date)
  const [rooms, bookings, user] = await Promise.all([
    apiGet('/api/resources', (d) => resource.array().parse(d)),
    apiGet(`/api/staff/bookings?date=${date}`, (d) => staffBooking.array().parse(d)),
    currentUser(),
  ])
  const now = Date.now()

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-0">คิวรายวัน</h1>
          <p className="muted">{dayLong(date)}</p>
        </div>
        <DayNav date={date} path="/staff" />
      </div>
      <Timeline
        date={date}
        rooms={rooms}
        bookings={bookings}
        nowMinute={Math.floor((now - bangkokTime(date, 0).getTime()) / 60_000)}
        viewerEmail={user?.email ?? ''}
      />
    </>
  )
}
