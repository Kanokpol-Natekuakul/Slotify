import { booking, formatBaht, formatDateTime } from '@slotify/shared'
import { apiGet } from '../../../lib/api'
import { PayButton } from './pay-button'

export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const found = await apiGet(`/api/bookings/${id}`, (data) => booking.parse(data))

  return (
    <>
      <h1>ชำระเงิน</h1>
      <p>
        {found.resourceName} {formatDateTime(found.startsAt)} ถึง {formatDateTime(found.endsAt)}
      </p>
      <p>
        <strong>{formatBaht(found.invoice.total)}</strong>
      </p>
      {found.status === 'PENDING' ? (
        <>
          <p className="muted">หน้านี้จำลอง payment gateway ไม่มีการตัดเงินจริง ต้องจ่ายก่อน {formatDateTime(found.dueAt)}</p>
          <PayButton bookingId={found.id} />
        </>
      ) : (
        <p>สถานะ: {found.status}</p>
      )}
    </>
  )
}
