import { bangkokDate, booking, formatBaht, formatDateTime, revenueDay } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { ActionButton } from '../../components/action-button'
import { apiGet, currentUser } from '../../lib/api'

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const role = (await currentUser())?.role
  if (role !== 'staff' && role !== 'admin') notFound()
  const requested = (await searchParams).date
  const date = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : bangkokDate(new Date(Date.now()))
  const bookings = await apiGet(`/api/staff/bookings?date=${date}`, (d) => booking.array().parse(d))

  const revenue = await apiGet('/api/staff/revenue', (d) => revenueDay.array().parse(d))

  return (
    <>
      <h1>รายการจองของวัน</h1>
      <form className="stack" method="get">
        <input type="date" name="date" defaultValue={date} aria-label="วันที่" />
        <button>ดู</button>
      </form>
      {bookings.length === 0 ? (
        <p className="muted">ไม่มีการจอง</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>ห้อง</th>
                <th>เริ่ม</th>
                <th>ถึง</th>
                <th>สถานะ</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {bookings.map((b) => (
                <tr key={b.id}>
                  <td>{b.resourceName}</td>
                  <td>{formatDateTime(b.startsAt)}</td>
                  <td>{formatDateTime(b.endsAt)}</td>
                  <td>{b.status}</td>
                  <td>
                    {b.status === 'CONFIRMED' && <ActionButton path={`/api/staff/bookings/${b.id}/check-in`} label="Check-in" />}
                    {b.status === 'CHECKED_IN' && <ActionButton path={`/api/staff/bookings/${b.id}/complete`} label="เสร็จสิ้น" />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>รายรับ 30 วันล่าสุด</h2>
      <p>
        <strong>สุทธิ {formatBaht(revenue.reduce((sum, day) => sum + day.net, 0))}</strong>
      </p>
      {revenue.length > 0 && (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>วันที่</th>
                <th>รับ</th>
                <th>คืน</th>
                <th>สุทธิ</th>
              </tr>
            </thead>
            <tbody>
              {revenue.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td>{formatBaht(day.charged)}</td>
                  <td>{formatBaht(day.refunded)}</td>
                  <td>{formatBaht(day.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
