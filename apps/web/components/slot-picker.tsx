'use client'

import {
  bangkokTime,
  booking,
  canBook,
  formatBaht,
  formatMinute,
  FREE_CANCEL_HOURS,
  LATE_CANCEL_PENALTY_PERCENT,
  quote,
  SLOT_MINUTES,
  type Quote,
  type Resource,
} from '@slotify/shared'
import { Zap } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../lib/client'
import type { RoomDay } from '../lib/rooms'

interface Props {
  room: Resource
  date: string
  nowMinute: number
  day: RoomDay
  signedIn: boolean
  initial?: { start: number; end: number }
  /** มีค่าเมื่อกำลังเลื่อนเวลาของการจองเดิม */
  moving?: { bookingId: string; total: number; paid: boolean }
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, (to - from) / SLOT_MINUTES) }, (_, i) => from + i * SLOT_MINUTES)

const look = {
  free: 'border-line bg-surface text-ink hover:border-brand',
  picked: 'border-brand bg-brand text-white',
  busy: 'border-transparent bg-done-bg text-soft',
  setup: 'border-dashed border-line bg-bg text-soft',
  past: 'border-transparent bg-transparent text-soft line-through',
  mine: 'border-ok bg-ok-bg text-ok',
  waiting: 'border-warn bg-warn-bg text-warn',
}

export function SlotPicker({ room, date, nowMinute, day, signedIn, initial, moving }: Props) {
  const router = useRouter()
  const [picked, setPicked] = useState(initial)
  const [price, setPrice] = useState<{ key: string; quote?: Quote; error?: string }>()
  const [sending, setSending] = useState(false)

  const free = (start: number, end: number) => canBook(start, end, room, day.taken, nowMinute)
  // ข้อมูลอาจเปลี่ยนหลังเลือกไว้ เช่น มีคนอื่นจองตัดหน้า
  const selection = picked && free(picked.start, picked.end) ? picked : undefined
  const key = selection
    ? JSON.stringify({
        resourceId: room.id,
        startsAt: bangkokTime(date, selection.start).toISOString(),
        endsAt: bangkokTime(date, selection.end).toISOString(),
      })
    : ''

  useEffect(() => {
    if (!key) return
    let stale = false
    apiSend('POST', '/api/bookings/quote', JSON.parse(key))
      .then((data) => !stale && setPrice({ key, quote: quote.parse(data) }))
      .catch((e: Error) => !stale && setPrice({ key, error: e.message }))
    return () => {
      stale = true
    }
  }, [key])

  const current = key && price?.key === key ? price : undefined

  function pick(minute: number) {
    const next = minute + SLOT_MINUTES
    if (selection && minute >= selection.start && free(selection.start, next)) return setPicked({ start: selection.start, end: next })
    setPicked({ start: minute, end: free(minute, minute + 60) ? minute + 60 : next })
  }

  function slot(minute: number) {
    const rate = day.prices.find((p) => minute >= p.from && minute < p.to)?.hourlyRate ?? room.baseHourlyRate
    const taken = day.taken.find((t) => minute >= t.from && minute < t.to)
    if (selection && minute >= selection.start && minute < selection.end) return { state: 'picked' as const, note: 'เลือกอยู่', peak: rate > room.baseHourlyRate }
    if (taken?.own && minute < taken.own.until) {
      return taken.own.waiting ? { state: 'waiting' as const, note: 'คุณ รอจ่าย', peak: false } : { state: 'mine' as const, note: 'ของคุณ', peak: false }
    }
    if (taken?.own) return { state: 'setup' as const, note: 'เตรียมห้อง', peak: false }
    if (taken) return { state: 'busy' as const, note: 'จองแล้ว', peak: false }
    if (minute <= nowMinute) return { state: 'past' as const, note: 'ผ่านไปแล้ว', peak: false }
    if (!free(minute, minute + SLOT_MINUTES)) return { state: 'setup' as const, note: 'เตรียมห้อง', peak: false }
    return { state: 'free' as const, note: 'ว่าง', peak: rate > room.baseHourlyRate }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!key) return
    setSending(true)
    try {
      const created = booking.parse(
        moving ? await apiSend('PATCH', `/api/bookings/${moving.bookingId}`, JSON.parse(key)) : await apiSend('POST', '/api/bookings', JSON.parse(key)),
      )
      if (moving) toast.success('เลื่อนเวลาแล้ว')
      router.push(`/bookings/${created.id}`)
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
      setPicked(undefined)
      setSending(false)
      router.refresh()
    }
  }

  const total = current?.quote ? formatBaht(current.quote.total) : selection ? 'กำลังคิดราคา' : 'ยังไม่ได้เลือกเวลา'
  const otherPrice = moving?.paid && current?.quote && current.quote.total !== moving.total
  const back = selection && `/resources/${room.id}?date=${date}&start=${selection.start}&end=${selection.end}`
  const confirm =
    !signedIn && back && current?.quote ? (
      <Link className="btn btn-primary" href={`/login?next=${encodeURIComponent(back)}`}>
        เข้าสู่ระบบเพื่อจอง
      </Link>
    ) : (
      <button className="btn btn-primary" disabled={!current?.quote || sending || otherPrice}>
        {moving ? 'ยืนยันเวลาใหม่' : signedIn ? 'ยืนยันและไปชำระเงิน' : 'เข้าสู่ระบบเพื่อจอง'}
      </button>
    )

  return (
    <form className="contents" onSubmit={submit}>
      <section aria-label="เลือกช่วงเวลา">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
          {range(room.openMinute, room.closeMinute).map((minute) => {
            const { state, note, peak } = slot(minute)
            return (
              <button
                key={minute}
                type="button"
                className={`tabular flex h-14 flex-col items-center justify-center border p-0 leading-tight disabled:opacity-100 ${look[state]}`}
                disabled={state !== 'free' && state !== 'picked'}
                aria-pressed={state === 'picked'}
                aria-label={`${formatMinute(minute)} ${note}${peak ? ' ช่วงราคาพิเศษ' : ''}`}
                onClick={() => pick(minute)}
              >
                <span className="font-semibold">{formatMinute(minute)}</span>
                <span className="flex items-center gap-0.5 text-xs">
                  {peak && <Zap className={`size-3 ${state === 'picked' ? '' : 'text-warn'}`} />}
                  {peak && state === 'free' ? 'Peak' : note}
                </span>
              </button>
            )
          })}
        </div>
        <p className="muted mt-3 text-sm">แตะช่องว่างเพื่อเลือกเวลาเริ่ม แล้วแตะช่องถัดไปเพื่อต่อเวลา ช่องละ {SLOT_MINUTES} นาที</p>
      </section>

      <aside className="card flex h-fit flex-col gap-3 lg:sticky lg:top-4 lg:col-start-2 lg:row-span-2 lg:row-start-1" aria-live="polite">
        <h2 className="m-0">{moving ? 'เวลาใหม่' : 'สรุปการจอง'}</h2>
        {otherPrice && <p className="error text-sm">จ่ายแล้ว {formatBaht(moving.total)} เลื่อนได้เฉพาะเวลาที่ราคาเท่ากัน</p>}
        {selection ? (
          <>
            <p className="tabular font-semibold">
              {formatMinute(selection.start)} - {formatMinute(selection.end)}
            </p>
            <ul className="tabular space-y-1 text-sm">
              {current?.quote?.lines.map((line) => (
                <li key={line.startsAt} className="flex justify-between gap-3">
                  <span>
                    {line.label} ({formatBaht(line.hourlyRate)}/ชม.)
                  </span>
                  <span>{formatBaht(line.amount)}</span>
                </li>
              ))}
            </ul>
            {current?.error && <p className="error text-sm">{current.error}</p>}
          </>
        ) : (
          <p className="muted text-sm">เลือกช่วงเวลาทางซ้ายเพื่อดูราคา</p>
        )}
        <p className="tabular flex justify-between border-t border-line pt-3">
          <span>ยอดสุทธิ</span>
          <strong className="text-xl">{total}</strong>
        </p>
        <ul className="muted list-disc space-y-1 pl-5 text-sm">
          {room.bufferMinutes > 0 && <li>เว้นเวลาเตรียมห้อง {room.bufferMinutes} นาทีหลังการจอง ไม่คิดเงิน</li>}
          {moving ? <li>เลื่อนเวลาไม่ต่ออายุกำหนดชำระ</li> : <li>ต้องชำระภายใน 15 นาทีหลังจอง</li>}
          <li>ยกเลิกฟรีก่อนเริ่ม {FREE_CANCEL_HOURS} ชั่วโมง หลังจากนั้นหัก {LATE_CANCEL_PENALTY_PERCENT}% ของยอดที่จ่าย</li>
        </ul>
        {selection && (
          <button type="button" className="btn text-sm" onClick={() => setPicked(undefined)}>
            ล้างที่เลือก
          </button>
        )}
        <div className="hidden lg:grid">{confirm}</div>
      </aside>

      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3 lg:hidden">
        <strong className="tabular">{total}</strong>
        {confirm}
      </div>
    </form>
  )
}
