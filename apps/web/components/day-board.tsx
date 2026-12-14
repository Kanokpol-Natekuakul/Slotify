'use client'

import { bangkokTime, canBook, formatBaht, formatMinute, quote, SLOT_MINUTES, type Quote, type Resource } from '@slotify/shared'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { apiSend } from '../lib/client'

export interface RoomDay {
  room: Resource
  taken: { from: number; to: number; own?: { until: number; waiting: boolean; id: string } }[]
  prices: { from: number; to: number; hourlyRate: number; label: string }[]
}

interface Selection {
  roomId: string
  start: number
  end: number
}

const dayName = new Intl.DateTimeFormat('th-TH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Bangkok' })

const range = (from: number, to: number) => Array.from({ length: Math.max(0, (to - from) / SLOT_MINUTES) }, (_, i) => from + i * SLOT_MINUTES)

export function DayBoard({ date, nowMinute, days }: { date: string; nowMinute: number; days: RoomDay[] }) {
  const [picked, setPicked] = useState<Selection>()

  const free = (day: RoomDay, start: number, end: number) => canBook(start, end, day.room, day.taken, nowMinute)
  const selectedDay = days.find((d) => d.room.id === picked?.roomId)
  // ข้อมูลอาจเปลี่ยนหลังเลือกไว้ เช่น มีคนอื่นจองตัดหน้า
  const selection = picked && selectedDay && free(selectedDay, picked.start, picked.end) ? picked : undefined

  function pick(day: RoomDay, minute: number) {
    const next = minute + SLOT_MINUTES
    if (selection?.roomId === day.room.id && minute >= selection.start && free(day, selection.start, next)) {
      setPicked({ ...selection, end: next })
    } else {
      setPicked({ roomId: day.room.id, start: minute, end: free(day, minute, minute + 60) ? minute + 60 : next })
    }
  }

  function cell(day: RoomDay, minute: number) {
    const taken = day.taken.find((t) => minute >= t.from && minute < t.to)
    const price = day.prices.find((p) => minute >= p.from && minute < p.to)
    const rate = price?.hourlyRate ?? day.room.baseHourlyRate
    const peak = rate > day.room.baseHourlyRate
    if (taken?.own && minute < taken.own.until) {
      return { state: taken.own.waiting ? 'waiting' : 'mine', text: taken.own.waiting ? 'ของคุณ รอจ่าย' : 'ของคุณ จองแล้ว', peak: false }
    }
    if (taken?.own) return { state: 'setup', text: 'เว้นไว้เตรียมห้อง', peak: false }
    if (taken) return { state: 'busy', text: 'ไม่ว่าง', peak: false }
    if (minute <= nowMinute) return { state: 'past', text: 'ผ่านไปแล้ว', peak: false }
    if (!free(day, minute, minute + SLOT_MINUTES)) return { state: 'setup', text: 'เว้นไว้เตรียมห้อง', peak: false }
    return { state: 'free', text: `ว่าง ${formatBaht(rate)} ต่อชั่วโมง`, peak }
  }

  return (
    <>
      <ul className="legend">
        <li><i data-state="free" />ว่าง</li>
        <li><i data-state="free" data-peak />ราคาพิเศษ</li>
        <li><i data-state="picked" />ที่เลือก</li>
        <li><i data-state="waiting" />ของคุณ รอจ่าย</li>
        <li><i data-state="mine" />ของคุณ จองแล้ว</li>
        <li><i data-state="busy" />ไม่ว่าง</li>
        <li><i data-state="setup" />เตรียมห้อง</li>
      </ul>

      <div className="hall">
        {days.map((day) => (
          <section className="row" key={day.room.id} aria-label={day.room.name}>
            <div className="room">
              <Link href={`/resources/${day.room.id}?date=${date}`}>{day.room.name}</Link>
              <span className="muted">{formatBaht(day.room.baseHourlyRate)} ต่อชั่วโมง</span>
            </div>
            <div className="seats">
              {range(day.room.openMinute, day.room.closeMinute).map((minute) => {
                const info = cell(day, minute)
                const on = selection?.roomId === day.room.id && minute >= selection.start && minute < selection.end
                const label = `${day.room.name} ${formatMinute(minute)} ${on ? 'เลือกอยู่' : info.text}`
                return (
                  <button
                    key={minute}
                    type="button"
                    className="seat"
                    data-state={on ? 'picked' : info.state}
                    data-peak={(!on && info.peak) || undefined}
                    disabled={info.state !== 'free'}
                    aria-pressed={on}
                    aria-label={label}
                    title={label}
                    onClick={() => pick(day, minute)}
                  >
                    {formatMinute(minute)}
                  </button>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {selection && selectedDay ? (
        <Checkout date={date} day={selectedDay} selection={selection} free={free} onChange={setPicked} />
      ) : (
        <p className="muted">แตะช่องว่างเพื่อเลือกเวลาเริ่ม แล้วแตะช่องถัดไปในห้องเดียวกันเพื่อต่อเวลา</p>
      )}
    </>
  )
}

interface CheckoutProps {
  date: string
  day: RoomDay
  selection: Selection
  free: (day: RoomDay, start: number, end: number) => boolean
  onChange: (selection: Selection | undefined) => void
}

function Checkout({ date, day, selection, free, onChange }: CheckoutProps) {
  const router = useRouter()
  const [price, setPrice] = useState<{ key: string; quote?: Quote; error?: string }>()
  const [error, setError] = useState<{ key: string; message: string }>()
  const [busy, setBusy] = useState(false)
  const { room } = day
  const key = JSON.stringify({
    resourceId: room.id,
    startsAt: bangkokTime(date, selection.start).toISOString(),
    endsAt: bangkokTime(date, selection.end).toISOString(),
  })

  useEffect(() => {
    let stale = false
    apiSend('POST', '/api/bookings/quote', JSON.parse(key))
      .then((data) => !stale && setPrice({ key, quote: quote.parse(data) }))
      .catch((e: Error) => !stale && setPrice({ key, error: e.message }))
    return () => {
      stale = true
    }
  }, [key])

  const current = price?.key === key ? price : undefined
  const slots = range(room.openMinute, room.closeMinute)
  const starts = slots.filter((m) => free(day, m, m + SLOT_MINUTES))
  const ends = slots.map((m) => m + SLOT_MINUTES).filter((m) => free(day, selection.start, m))

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(undefined)
    try {
      await apiSend('POST', '/api/bookings', JSON.parse(key))
      router.push('/bookings')
    } catch (e) {
      setError({ key, message: (e as Error).message })
      setBusy(false)
    }
    router.refresh()
  }

  return (
    <form className="ticket" onSubmit={submit} aria-label="จองเวลาที่เลือก">
      <div className="ticket-body">
        <h2>{room.name}</h2>
        <p>{dayName.format(bangkokTime(date, selection.start))}</p>
        <div className="times">
          <label>
            เริ่ม
            <select
              value={selection.start}
              onChange={(e) => {
                const start = Number(e.target.value)
                const end = free(day, start, selection.end) ? selection.end : start + SLOT_MINUTES
                onChange({ roomId: room.id, start, end })
              }}
            >
              {starts.map((m) => (
                <option key={m} value={m}>
                  {formatMinute(m)}
                </option>
              ))}
            </select>
          </label>
          <label>
            ถึง
            <select value={selection.end} onChange={(e) => onChange({ ...selection, end: Number(e.target.value) })}>
              {ends.map((m) => (
                <option key={m} value={m}>
                  {formatMinute(m)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted">ยกเลิกฟรีก่อนเริ่ม 24 ชั่วโมง หลังจากนั้นมีค่าปรับ 50%</p>
      </div>
      <div className="stub">
        <div className="price" aria-live="polite">
          {current?.quote ? (
            <>
              <strong>{formatBaht(current.quote.total)}</strong>
              <span className="muted">{current.quote.lines.map((l) => `${l.label} ${formatBaht(l.amount)}`).join(', ')}</span>
            </>
          ) : (
            <span className="muted">{current?.error ?? 'กำลังคิดราคา'}</span>
          )}
        </div>
        <button className="primary" disabled={busy}>
          จองห้องนี้
        </button>
        <button type="button" className="plain" onClick={() => onChange(undefined)}>
          ล้างที่เลือก
        </button>
        {error?.key === key && <p className="error">{error.message}</p>}
      </div>
    </form>
  )
}
