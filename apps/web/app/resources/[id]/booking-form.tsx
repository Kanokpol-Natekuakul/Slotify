'use client'

import { bangkokTime, formatMinute, SLOT_MINUTES, type Resource } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { apiSend } from '../../../lib/client'

export function BookingForm({ resource, date }: { resource: Resource; date: string }) {
  const router = useRouter()
  const [start, setStart] = useState(resource.openMinute)
  const [end, setEnd] = useState(resource.openMinute + 60)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const slots = Array.from({ length: (resource.closeMinute - resource.openMinute) / SLOT_MINUTES + 1 }, (_, i) => resource.openMinute + i * SLOT_MINUTES)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await apiSend('POST', '/api/bookings', {
        resourceId: resource.id,
        startsAt: bangkokTime(date, start).toISOString(),
        endsAt: bangkokTime(date, end).toISOString(),
      })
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
      {error && <p className="error">{error}</p>}
      <button disabled={busy || end <= start}>จอง</button>
    </form>
  )
}
