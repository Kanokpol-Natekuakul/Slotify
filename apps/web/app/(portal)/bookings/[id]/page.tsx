import { booking, bookingEvent, formatBaht, FREE_CANCEL_HOURS } from '@slotify/shared'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Badge } from '../../../../components/badge'
import { CancelDialog } from '../../../../components/cancel-dialog'
import { apiGet } from '../../../../lib/api'
import { bookingStatusLabel, invoiceStatusLabel } from '../../../../lib/status'
import { clock, dayShort, span } from '../../../../lib/time'
import { PaymentPanel } from './payment-panel'

const reasons: Record<string, string> = {
  created: 'สร้างรายการจอง',
  'payment received': 'ชำระเงินสำเร็จ',
  'cancelled by owner': 'ยกเลิกโดยผู้จอง',
  'cancelled by staff': 'ยกเลิกโดยร้าน',
  'checked in': 'เช็คอินเข้าใช้งาน',
  'completed by staff': 'ปิดการใช้งาน',
  'time ended': 'หมดเวลาใช้งาน',
  'payment window passed': 'ไม่ได้ชำระในเวลา',
  'did not check in': 'ไม่ได้มาเช็คอิน',
}
const describe = (reason: string) => {
  const moved = /^rescheduled from (.+)$/.exec(reason)?.[1]
  return moved ? `เลื่อนเวลา จาก ${dayShort(moved)} ${clock(moved)}` : (reasons[reason] ?? reason)
}
const actors = { you: 'คุณ', staff: 'พนักงาน', system: 'ระบบ' }

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [found, history] = await Promise.all([
    apiGet(`/api/bookings/${id}`, (data) => booking.parse(data)),
    apiGet(`/api/bookings/${id}/history`, (data) => bookingEvent.array().parse(data)),
  ])
  const cancellable = (found.status === 'PENDING' || found.status === 'CONFIRMED') && Date.parse(found.startsAt) > Date.now() && history[0]?.by === 'you'

  return (
    <>
      <Link href="/bookings" className="mb-2 inline-flex items-center gap-1 text-sm">
        <ArrowLeft className="size-4" /> การจองของฉัน
      </Link>
      <h1>{found.resourceName}</h1>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge label={bookingStatusLabel[found.status]} />
        <Badge label={invoiceStatusLabel[found.invoice.status]} />
        <span className="muted text-sm">รหัส <span className="tabular">{found.id.slice(0, 8).toUpperCase()}</span></span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[65fr_35fr]">
        <div className="space-y-4">
          <section className="card">
            <h2 className="mt-0">รายละเอียด</h2>
            <p className="tabular">
              {dayShort(found.startsAt)} เวลา {span(found.startsAt, found.endsAt)}
            </p>
            <ul className="tabular mt-3 space-y-1">
              {found.invoice.lines.map((line) => (
                <li key={line.startsAt} className="flex justify-between gap-3">
                  <span>
                    {line.label} {span(line.startsAt, line.endsAt)}
                  </span>
                  <span>{formatBaht(line.amount)}</span>
                </li>
              ))}
              {found.invoice.penalty > 0 && (
                <li className="error flex justify-between gap-3">
                  <span>ค่าธรรมเนียมยกเลิก</span>
                  <span>{formatBaht(found.invoice.penalty)}</span>
                </li>
              )}
              <li className="flex justify-between gap-3 border-t border-line pt-2 font-semibold">
                <span>ยอดสุทธิ</span>
                <span>{formatBaht(found.invoice.total)}</span>
              </li>
            </ul>
          </section>

          <section className="card">
            <h2 className="mt-0">ประวัติสถานะ</h2>
            <ol className="ml-1 border-l-2 border-line">
              {history.map((event) => (
                <li key={`${event.at}-${event.toStatus}`} className="relative pb-4 pl-4 last:pb-0">
                  <span className="absolute top-2 -left-[5px] size-2 rounded-full bg-brand" />
                  <p className="font-medium">{describe(event.reason)}</p>
                  <p className="muted tabular text-sm">
                    {dayShort(event.at)} {clock(event.at)}, โดย{actors[event.by]}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="card h-fit space-y-3">
          {found.status === 'PENDING' ? (
            <PaymentPanel bookingId={found.id} dueAt={found.dueAt} />
          ) : (
            <p className="muted">ไม่มีรายการที่ต้องชำระ</p>
          )}
          {cancellable && (found.status === 'PENDING' || Date.parse(found.startsAt) - Date.now() > FREE_CANCEL_HOURS * 3600_000) && (
            <Link className="btn block text-center no-underline" href={`/bookings/${found.id}/reschedule`}>
              เลื่อนเวลา
            </Link>
          )}
          {cancellable && <CancelDialog booking={found} />}
        </aside>
      </div>
    </>
  )
}
