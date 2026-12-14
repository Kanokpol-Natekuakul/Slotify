'use client'

import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../../../lib/client'

export function PasswordForm() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setError('')
    try {
      await apiSend('POST', '/api/auth/password', Object.fromEntries(new FormData(form)))
      form.reset()
      toast.success('เปลี่ยนรหัสผ่านแล้ว เครื่องอื่นถูกออกจากระบบ')
    } catch (e) {
      const message = (e as Error).message
      setError(message === 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง' : message)
    }
    setBusy(false)
  }

  return (
    <form className="card grid gap-3" onSubmit={submit}>
      <h2 className="m-0">เปลี่ยนรหัสผ่าน</h2>
      <label>
        รหัสผ่านปัจจุบัน
        <input name="currentPassword" type="password" required autoComplete="current-password" />
      </label>
      <label>
        รหัสผ่านใหม่ (อย่างน้อย 10 ตัว)
        <input name="newPassword" type="password" required minLength={10} autoComplete="new-password" />
      </label>
      {error && <p className="error">{error}</p>}
      <button className="btn btn-primary" disabled={busy}>
        บันทึกรหัสใหม่
      </button>
    </form>
  )
}
