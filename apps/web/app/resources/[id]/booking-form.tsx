'use client'

import { bangkokTime, formatBaht, formatMinute, quote, SLOT_MINUTES, type Quote, type Resource } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { apiSend } from '../../../lib/client'

export function BookingForm({ resource, date }: { resource: Resource; date: string }) {
  const router = useRouter()
  const [start, setStart] = useState(resource.openMinute)
  const [end, setEnd] = useState(resource.openMinute + 60)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const slots = Array.from({ length: (resource.closeMinute - resource.openMinute) / SLOT_MINUTES + 1 }, (_, i) => resource.openMinute + i * SLOT_MINUTES)

  const body = {
    resourceId: resource.id,
    startsAt: bangkokTime(date, start).toISOString(),
    endsAt: bangkokTime(date, end).toISOString(),
  }
  const key = JSON.stringify(body)
  const [price, setPrice] = useState<{ key: string; quote?: Quote; error?: string }>()

  useEffect(() => {
    if (end <= start) return
    let stale = false
    apiSend('POST', '/api/bookings/quote', JSON.parse(key))
      .then((data) => !stale && setPrice({ key, quote: quote.parse(data) }))
      .catch((e: Error) => !stale && setPrice({ key, error: e.message }))
    return () => {
      stale = true
    }
  }, [key, start, end])

  const current = price?.key === key ? price : undefined

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await apiSend('POST', '/api/bookings', body)
      router.push('/bookings')
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
      router.refresh()
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      <label>
        เริ่ม
        <select value={start} onChange={(e) => setStart(Number(e.target.value))}>
          {slots.slice(0, -1).map((m) => (
            <option key={m} value={m}>
              {formatMinute(m)}
            </option>
          ))}
        </select>
      </label>
      <label>
        ถึง
        <select value={end} onChange={(e) => setEnd(Number(e.target.value))}>
          {slots.filter((m) => m > start).map((m) => (
            <option key={m} value={m}>
              {formatMinute(m)}
            </option>
          ))}
        </select>
      </label>
      {current?.quote && (
        <ul>
          {current.quote.lines.map((line) => (
            <li key={line.startsAt}>
              {line.label}: {formatBaht(line.amount)}
            </li>
          ))}
          <li>
            <strong>รวม {formatBaht(current.quote.total)}</strong>
          </li>
        </ul>
      )}
      {current?.error && <p className="muted">{current.error}</p>}
      {error && <p className="error">{error}</p>}
      <button disabled={busy || end <= start}>จอง</button>
    </form>
  )
}
