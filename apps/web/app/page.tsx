import { healthResponse } from '@slotify/shared'
import { apiFetch } from '../lib/api'

async function apiIsUp() {
  try {
    const res = await apiFetch('/api/health')
    return res.ok && healthResponse.safeParse(await res.json()).success
  } catch (error) {
    // ให้ error ภายในของ Next (เช่น dynamic rendering) ทำงานต่อ
    if (error instanceof Error && 'digest' in error) throw error
    return false
  }
}

export default async function Home() {
  return (
    <main>
      <h1>Slotify</h1>
      <p>API: {(await apiIsUp()) ? 'พร้อมใช้งาน' : 'ติดต่อไม่ได้'}</p>
    </main>
  )
}
