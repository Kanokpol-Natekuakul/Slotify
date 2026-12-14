import { cookies } from 'next/headers'

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001'

/** ใช้ใน Server Component: ส่ง cookie ของผู้ใช้ต่อให้ Fastify และไม่ cache */
export async function apiFetch(path: string) {
  const cookie = (await cookies()).toString()
  return fetch(`${apiUrl}${path}`, { headers: { cookie }, cache: 'no-store' })
}
