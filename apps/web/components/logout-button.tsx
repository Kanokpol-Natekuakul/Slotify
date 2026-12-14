'use client'

import { useRouter } from 'next/navigation'
import { apiSend } from '../lib/client'

export function LogoutButton() {
  const router = useRouter()
  return (
    <button
      type="button"
      onClick={async () => {
        await apiSend('POST', '/api/auth/logout')
        router.push('/resources')
        router.refresh()
      }}
    >
      ออกจากระบบ
    </button>
  )
}
