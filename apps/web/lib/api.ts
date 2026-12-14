import { sessionUser } from '@slotify/shared'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001'

/** ใช้ใน Server Component: ส่ง cookie ของผู้ใช้ต่อให้ Fastify และไม่ cache */
export async function apiFetch(path: string) {
  const cookie = (await cookies()).toString()
  return fetch(`${apiUrl}${path}`, { headers: { cookie }, cache: 'no-store' })
}

/** เรียก API แบบต้อง login ถ้า session หมดอายุจะพาไปหน้า login */
export async function apiGet<T>(path: string, parse: (data: unknown) => T): Promise<T> {
  const res = await apiFetch(path)
  if (res.status === 401) redirect('/login')
  if (!res.ok) throw new Error(`GET ${path} failed with ${res.status}`)
  return parse(await res.json())
}

export async function currentUser() {
  const res = await apiFetch('/api/auth/me')
  return res.ok ? sessionUser.parse(await res.json()) : null
}
