import { errorResponse } from '@slotify/shared'

/** เรียก API จากเบราว์เซอร์ โยน Error พร้อมข้อความจาก server */
export async function apiSend(method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown) {
  const res = await fetch(path, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data: unknown = res.status === 204 ? null : await res.json().catch(() => null)
  if (!res.ok) {
    const parsed = errorResponse.safeParse(data)
    throw new Error(parsed.success ? parsed.data.error.message : `คำขอล้มเหลว (${res.status})`)
  }
  return data
}
