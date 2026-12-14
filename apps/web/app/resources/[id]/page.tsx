import { bangkokDate, bangkokMinuteOfDay, busyRange, formatBaht, formatMinute, resource } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { apiGet } from '../../../lib/api'
import { BookingForm } from './booking-form'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ date?: string }>
}

export default async function ResourcePage({ params, searchParams }: Props) {
  const { id } = await params
  const requested = (await searchParams).date
  const date = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : bangkokDate(new Date(Date.now()))
  const resources = await apiGet('/api/resources', (data) => resource.array().parse(data))
  const found = resources.find((r) => r.id === id)
  if (!found) notFound()
  const busy = await apiGet(`/api/resources/${id}/busy?date=${date}`, (data) => busyRange.array().parse(data))

  return (
    <>
      <h1>{found.name}</h1>
      <p>
        {formatBaht(found.baseHourlyRate)} ต่อชั่วโมง เปิด {formatMinute(found.openMinute)} ถึง {formatMinute(found.closeMinute)}
      </p>

      <form className="stack" method="get">
        <label>
          วันที่
          <input type="date" name="date" defaultValue={date} />
        </label>
        <button>ดูเวลาว่าง</button>
      </form>

      <h2>ช่วงที่ไม่ว่าง</h2>
      {busy.length === 0 ? (
        <p className="muted">ว่างทั้งวัน</p>
      ) : (
        <ul>
          {busy.map((b) => (
            <li key={b.startsAt}>
              {formatMinute(bangkokMinuteOfDay(new Date(b.startsAt)))} ถึง{' '}
              {formatMinute(bangkokMinuteOfDay(new Date(b.blockedUntil)))}
            </li>
          ))}
        </ul>
      )}

      <h2>จอง</h2>
      <BookingForm key={date} resource={found} date={date} />
    </>
  )
}
