'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { apiSend } from '../../../lib/client'

export function LoginForm({ next }: { next: string }) {
  const router = useRouter()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await apiSend('POST', `/api/auth/${mode}`, Object.fromEntries(new FormData(event.currentTarget)))
      router.push(next)
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  return (
    <form className="card mx-auto grid w-full max-w-sm gap-3" onSubmit={submit}>
      {mode === 'register' && (
        <label>
          ชื่อ
          <input name="name" required autoComplete="name" />
        </label>
      )}
      <label>
        อีเมล
        <input name="email" type="email" required autoComplete="email" />
      </label>
      <label>
        รหัสผ่าน
        <input
          name="password"
          type="password"
          required
          minLength={mode === 'register' ? 10 : undefined}
          autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
        />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>{mode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}</button>
      <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
        {mode === 'login' ? 'ยังไม่มีบัญชี' : 'มีบัญชีแล้ว'}
      </button>
    </form>
  )
}
