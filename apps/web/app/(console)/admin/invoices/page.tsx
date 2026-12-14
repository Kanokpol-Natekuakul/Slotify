import { adminInvoice, formatBaht } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { Badge } from '../../../../components/badge'
import { apiGet, currentUser } from '../../../../lib/api'
import { bookingStatusLabel, invoiceStatusLabel } from '../../../../lib/status'
import { clock, dayShort } from '../../../../lib/time'

export default async function InvoicesPage() {
  if ((await currentUser())?.role !== 'admin') notFound()
  const invoices = await apiGet('/api/admin/invoices', (d) => adminInvoice.array().parse(d))

  return (
    <>
      <h1>บิลและการชำระเงิน</h1>
      <p className="muted mb-4 text-sm">
        100 บิลล่าสุด กดที่บิลเพื่อดูรายการรับและคืนเงินพร้อม payload ที่บันทึกไว้ คำขอที่ลายเซ็นผิดหรือส่งซ้ำไม่ได้ถูกเก็บ จึงไม่แสดงที่นี่
      </p>
      {invoices.length === 0 && <p className="card muted">ยังไม่มีบิล</p>}
      <ul className="space-y-2">
        {invoices.map((invoice) => (
          <li key={invoice.bookingId} className="card">
            <details>
              <summary className="flex cursor-pointer flex-wrap items-center gap-x-5 gap-y-2">
                <span className="tabular muted w-24">{invoice.bookingId.slice(0, 8).toUpperCase()}</span>
                <span className="min-w-48 flex-1">
                  <strong>{invoice.resourceName}</strong>{' '}
                  <span className="muted tabular">
                    {dayShort(invoice.startsAt)} {clock(invoice.startsAt)}
                  </span>
                  <span className="muted block text-sm">{invoice.customer.email}</span>
                </span>
                <span className="tabular font-semibold">{formatBaht(invoice.total)}</span>
                <Badge label={bookingStatusLabel[invoice.bookingStatus]} />
                <Badge label={invoiceStatusLabel[invoice.status]} />
              </summary>
              <div className="mt-3 space-y-3 border-t border-line pt-3">
                {invoice.penalty > 0 && <p className="tabular">ค่าธรรมเนียมยกเลิก {formatBaht(invoice.penalty)}</p>}
                {invoice.transactions.length === 0 && <p className="muted">ยังไม่มีเงินเข้าออก</p>}
                {invoice.transactions.map((move) => (
                  <div key={`${move.type}-${move.externalTxId}`}>
                    <p className="tabular text-sm">
                      <strong>{move.type === 'CHARGE' ? 'รับเงิน' : 'คืนเงิน'}</strong> {formatBaht(move.amount)}, {dayShort(move.at)} {clock(move.at)},{' '}
                      <span className="muted break-all">{move.externalTxId}</span>
                    </p>
                    <pre className="mt-1 overflow-x-auto rounded-lg bg-done-bg p-3 text-xs">{JSON.stringify(move.payload, null, 2)}</pre>
                  </div>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}
