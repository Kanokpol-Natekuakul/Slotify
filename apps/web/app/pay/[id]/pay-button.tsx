'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apiSend } from '../../../lib/client'

export function PayButton({ bookingId }: { bookingId: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          try {
            await apiSend('POST', `/api/mock-gateway/${bookingId}/pay`)
            router.push('/bookings')
            router.refresh()
          } catch (e) {
            setError((e as Error).message)
            setBusy(false)
          }
        }}
      >
        จ่ายเงิน (จำลอง)
      </button>
      {error && <p className="error">{error}</p>}
    </>
  )
}
