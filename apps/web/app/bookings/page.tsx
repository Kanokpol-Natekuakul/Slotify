import { bangkokDate, bangkokMinuteOfDay, booking, formatBaht, formatMinute, type Booking, type BookingStatus } from '@slotify/shared'
import Link from 'next/link'
import { ActionButton } from '../../components/action-button'
import { apiGet } from '../../lib/api'

const statusText: Record<BookingStatus, string> = {
  PENDING: 'รอจ่าย',
  CONFIRMED: 'จองแล้ว',
  CHECKED_IN: 'เช็คอินแล้ว',
  COMPLETED: 'ใช้เสร็จแล้ว',
  CANCELLED: 'ยกเลิก',
  EXPIRED: 'หมดเวลาจ่าย',
  NO_SHOW: 'ไม่มาใช้',
}

const day = new Intl.DateTimeFormat('th-TH', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Bangkok' })
const time = (iso: string) => formatMinute(bangkokMinuteOfDay(new Date(iso)))
const active = (b: Booking) => b.status === 'PENDING' || b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'

function List({ items }: { items: Booking[] }) {
  return (
    <ul className="tickets">
      {items.map((b) => (
        <li key={b.id} data-status={b.status}>
          <div className="when">
            <strong>{day.format(new Date(b.startsAt))}</strong>
            <span>
              {time(b.startsAt)} ถึง {time(b.endsAt)}
            </span>
          </div>
          <div className="what">
            <Link href={`/resources/${b.resourceId}?date=${bangkokDate(new Date(b.startsAt))}`}>{b.resourceName}</Link>
            <span className="muted">
              {formatBaht(b.invoice.total)}
              {b.invoice.penalty > 0 && `, ค่าปรับ ${formatBaht(b.invoice.penalty)}`}
            </span>
          </div>
          <span className="status">
            {statusText[b.status]}
            {b.status === 'PENDING' && ` ก่อน ${time(b.dueAt)}`}
          </span>
          <div className="actions">
            {b.status === 'PENDING' && (
              <Link className="button primary" href={`/pay/${b.id}`}>
                จ่ายเงิน
              </Link>
            )}
            {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
              <ActionButton path={`/api/bookings/${b.id}/cancel`} label="ยกเลิก" confirm="ยกเลิกการจองนี้? ถ้าเหลือไม่ถึง 24 ชั่วโมง มีค่าปรับ 50%" />
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}

export default async function BookingsPage() {
  const bookings = await apiGet('/api/bookings', (data) => booking.array().parse(data))
  // API เรียงใหม่ไปเก่า รายการที่ยังใช้อยู่ให้อันที่ถึงก่อนอยู่บน
  const current = bookings.filter(active).reverse()
  const past = bookings.filter((b) => !active(b))

  return (
    <>
      <h1>การจองของฉัน</h1>
      {current.length === 0 ? (
        <p>
          ยังไม่มีการจองที่รออยู่ <Link href="/resources">เลือกเวลาว่าง</Link>
        </p>
      ) : (
        <List items={current} />
      )}
      {past.length > 0 && (
        <>
          <h2>ที่ผ่านมา</h2>
          <List items={past} />
        </>
      )}
    </>
  )
}
