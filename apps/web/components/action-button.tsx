'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { apiSend } from '../lib/client'

export function ActionButton({ path, label, confirm }: { path: string; label: string; confirm?: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          if (confirm && !window.confirm(confirm)) return
          setBusy(true)
          setError('')
          try {
            await apiSend('POST', path)
          } catch (e) {
            setError((e as Error).message)
          }
          setBusy(false)
          router.refresh()
        }}
      >
        {label}
      </button>
      {error && <span className="error"> {error}</span>}
    </>
  )
}
