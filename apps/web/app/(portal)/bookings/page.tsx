import { formatBaht, type Booking } from '@slotify/shared'
import Link from 'next/link'
import { Badge } from '../../../components/badge'
import { CancelDialog } from '../../../components/cancel-dialog'
import { myBookings } from '../../../lib/rooms'
import { bookingStatusLabel, invoiceStatusLabel } from '../../../lib/status'
import { dayShort, span } from '../../../lib/time'
import { Mascot } from '../../../components/mascot'

const tabs = [
  { key: 'upcoming', label: 'กำลังจะมาถึง', match: (b: Booking) => b.status === 'CONFIRMED' || b.status === 'CHECKED_IN' },
  { key: 'pending', label: 'รอชำระเงิน', match: (b: Booking) => b.status === 'PENDING' },
  { key: 'past', label: 'ประวัติย้อนหลัง', match: (b: Booking) => ['COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW'].includes(b.status) },
]

export default async function BookingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const requested = (await searchParams).tab
  const all = await myBookings()
  const active = tabs.find((t) => t.key === requested) ?? tabs[0]!
  // API เรียงใหม่ไปเก่า รายการที่ยังไม่ถึงให้อันที่ถึงก่อนอยู่บน
  const items = active.key === 'past' ? all.filter(active.match) : all.filter(active.match).reverse()
  const now = Date.now()

  return (
    <>
      <h1>การจองของฉัน</h1>
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-line" aria-label="หมวดการจอง">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/bookings?tab=${t.key}`}
            aria-current={t === active ? 'page' : undefined}
            className={`border-b-2 px-3 py-2 whitespace-nowrap no-underline ${t === active ? 'border-brand font-semibold text-brand' : 'border-transparent text-soft'}`}
          >
            {t.label} <span className="tabular">({all.filter(t.match).length})</span>
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <div className="card flex flex-col items-center gap-2 py-8">
          <Mascot mood="sleep" className="size-24" />
          <p>
            ไม่มีรายการในหมวดนี้ <Link href="/resources">เลือกห้องและเวลา</Link>
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((b) => (
            <li key={b.id} className="card flex flex-wrap items-center gap-x-6 gap-y-2">
              <div className="tabular w-32">
                <p className="font-semibold">{dayShort(b.startsAt)}</p>
                <p className="muted text-sm">{span(b.startsAt, b.endsAt)}</p>
              </div>
              <div className="min-w-40 flex-1">
                <Link href={`/bookings/${b.id}`} className="font-medium">
                  {b.resourceName}
                </Link>
                <p className="muted tabular text-sm">{formatBaht(b.invoice.total)}</p>
              </div>
              <div className="flex gap-2">
                <Badge label={bookingStatusLabel[b.status]} />
                <Badge label={invoiceStatusLabel[b.invoice.status]} />
              </div>
              <div className="flex gap-2">
                <Link className={`btn text-sm ${b.status === 'PENDING' ? 'btn-primary' : ''}`} href={`/bookings/${b.id}`}>
                  {b.status === 'PENDING' ? 'ชำระเงิน' : 'ดูรายละเอียด'}
                </Link>
                {(b.status === 'PENDING' || b.status === 'CONFIRMED') && Date.parse(b.startsAt) > now && <CancelDialog booking={b} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
