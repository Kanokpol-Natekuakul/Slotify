'use client'

import { checkInWindow, formatBaht, formatMinute, type Resource, type StaffBooking } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '../../../components/badge'
import { Modal } from '../../../components/modal'
import { apiSend } from '../../../lib/client'
import { bookingStatusLabel, invoiceStatusLabel, toneClass } from '../../../lib/status'
import { clock, minuteOn, span } from '../../../lib/time'

interface Props {
  date: string
  rooms: Resource[]
  bookings: StaffBooking[]
  nowMinute: number
  viewerEmail: string
}

const blocks = (b: StaffBooking) =>
  b.status === 'CONFIRMED' || b.status === 'CHECKED_IN' || b.status === 'COMPLETED' || (b.status === 'PENDING' && Date.parse(b.dueAt) > Date.now())

export function Timeline({ date, rooms, bookings, nowMinute, viewerEmail }: Props) {
  const router = useRouter()
  const [openId, setOpenId] = useState<string>()
  const [busy, setBusy] = useState(false)

  const shown = bookings.filter(blocks)
  const open = bookings.find((b) => b.id === openId)
  // ห้องที่ปิดไปแล้วแต่ยังมีคิวของวันนั้นต้องยังเห็น
  const rows = new Map(rooms.map((r) => [r.id, r.name]))
  for (const b of shown) rows.set(b.resourceId, b.resourceName)
  const first = Math.min(480, ...rooms.map((r) => r.openMinute))
  const last = Math.max(1320, ...rooms.map((r) => r.closeMinute))
  const at = (minute: number) => `${((minute - first) / (last - first)) * 100}%`
  const hours = Array.from({ length: (last - first) / 60 }, (_, i) => first + i * 60)

  async function act(path: string, done: string) {
    setBusy(true)
    try {
      await apiSend('POST', path)
      toast.success(done)
      setOpenId(undefined)
    } catch (e) {
      toast.error((e as Error).message)
    }
    setBusy(false)
    router.refresh()
  }

  function actions(b: StaffBooking) {
    const { from, to } = checkInWindow(new Date(b.startsAt), new Date(b.endsAt))
    const now = Date.now()
    const inWindow = now >= from.getTime() && now <= to.getTime()
    const own = b.customer.email === viewerEmail
    return (
      <div className="mt-4 space-y-2">
        {b.status === 'CONFIRMED' && (
          <>
            <button type="button" className="btn btn-primary w-full" disabled={busy || !inWindow} onClick={() => act(`/api/staff/bookings/${b.id}/check-in`, 'เช็คอินแล้ว')}>
              Check-in
            </button>
            {!inWindow && (
              <p className="muted text-sm">
                เช็คอินได้ช่วง {clock(from.toISOString())} - {clock(to.toISOString())} ของวันจอง
              </p>
            )}
          </>
        )}
        {b.status === 'CHECKED_IN' && (
          <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={() => act(`/api/staff/bookings/${b.id}/complete`, 'ปิดการใช้งานแล้ว')}>
            Complete
          </button>
        )}
        {(b.status === 'PENDING' || b.status === 'CONFIRMED') && Date.parse(b.startsAt) > now && !own && (
          <button type="button" className="btn w-full text-bad" disabled={busy} onClick={() => act(`/api/bookings/${b.id}/cancel`, 'ยกเลิกแล้ว คืนเงินเต็มจำนวนถ้าจ่ายแล้ว')}>
            ร้านยกเลิก (คืนเต็มจำนวน)
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <div className="card overflow-x-auto p-0">
        <div className="min-w-[56rem]">
          <div className="muted tabular flex border-b border-line text-xs">
            <span className="w-44 shrink-0 px-3 py-2">ห้อง</span>
            <div className="relative flex-1">
              {hours.map((m) => (
                <span key={m} className="absolute top-2 border-l border-line pl-1" style={{ left: at(m) }}>
                  {formatMinute(m)}
                </span>
              ))}
            </div>
          </div>
          {[...rows].map(([id, name]) => (
            <div key={id} className="flex border-b border-line last:border-0">
              <span className="w-44 shrink-0 px-3 py-4 text-sm font-medium">{name}</span>
              <div className="relative min-h-16 flex-1">
                {hours.map((m) => (
                  <span key={m} className="absolute inset-y-0 border-l border-line/60" style={{ left: at(m) }} />
                ))}
                {nowMinute > first && nowMinute < last && <span className="absolute inset-y-0 z-10 w-0.5 bg-bad" style={{ left: at(nowMinute) }} />}
                {shown
                  .filter((b) => b.resourceId === id)
                  .map((b) => {
                    const from = minuteOn(date, b.startsAt)
                    const to = minuteOn(date, b.endsAt)
                    const [status, tone] = bookingStatusLabel[b.status]
                    return (
                      <button
                        key={b.id}
                        type="button"
                        className={`absolute inset-y-2 overflow-hidden border-current px-1 py-0 text-left text-xs leading-tight ${toneClass[tone]}`}
                        style={{ left: at(from), width: `calc(${at(to)} - ${at(from)})` }}
                        aria-label={`${name} ${span(b.startsAt, b.endsAt)} ${b.customer.name} ${status}`}
                        onClick={() => setOpenId(b.id)}
                      >
                        <span className="block truncate font-semibold">{b.customer.name}</span>
                        <span className="block truncate">{status}</span>
                      </button>
                    )
                  })}
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="muted mt-2 text-sm">
        {shown.length === 0 ? 'ยังไม่มีคิวในวันนี้' : `${shown.length} คิว กดที่แท่งเพื่อเช็คอินหรือปิดการใช้งาน`}
        {bookings.length > shown.length && `, ยกเลิกหรือไม่ได้ใช้ ${bookings.length - shown.length} รายการ`}
      </p>

      <Modal title={open?.resourceName ?? ''} open={open !== undefined} onClose={() => setOpenId(undefined)}>
        {open && (
          <>
            <div className="mb-3 flex gap-2">
              <Badge label={bookingStatusLabel[open.status]} />
              <Badge label={invoiceStatusLabel[open.invoice.status]} />
            </div>
            <p className="tabular">
              {span(open.startsAt, open.endsAt)}, {formatBaht(open.invoice.total)}
            </p>
            <p>
              {open.customer.name} <span className="muted">{open.customer.email}</span>
            </p>
            {actions(open)}
          </>
        )}
      </Modal>
    </>
  )
}
