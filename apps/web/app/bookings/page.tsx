import { booking, formatBaht, formatDateTime } from '@slotify/shared'
import Link from 'next/link'
import { apiGet } from '../../lib/api'

export default async function BookingsPage() {
  const bookings = await apiGet('/api/bookings', (data) => booking.array().parse(data))

  return (
    <>
      <h1>การจองของฉัน</h1>
      {bookings.length === 0 ? (
        <p className="muted">ยังไม่มีการจอง</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>ห้อง</th>
                <th>เริ่ม</th>
                <th>ถึง</th>
                <th>ราคา</th>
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
                  <td>{formatBaht(b.invoice.total)}</td>
                  <td>{b.status}</td>
                  <td>{b.status === 'PENDING' && <Link href={`/pay/${b.id}`}>จ่ายเงิน</Link>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
