import { createHmac, timingSafeEqual } from 'node:crypto'

const TOLERANCE_SECONDS = 300

const hmac = (secret: string, timestamp: number, body: string) => createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')

export function signPayload(secret: string, body: string, now: Date) {
  const timestamp = Math.floor(now.getTime() / 1000)
  return `t=${timestamp},v1=${hmac(secret, timestamp, body)}`
}

/** ต้องตรวจกับ body ดิบ ถ้า parse แล้ว stringify ใหม่ byte จะไม่ตรง */
export function verifySignature(secret: string, body: string, header: string, now: Date) {
  const match = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header)
  if (!match) return false
  const timestamp = Number(match[1])
  // กันคนเอา request เก่าที่ดักได้มาส่งซ้ำ
  if (Math.abs(now.getTime() / 1000 - timestamp) > TOLERANCE_SECONDS) return false
  return timingSafeEqual(Buffer.from(match[2]!, 'hex'), Buffer.from(hmac(secret, timestamp, body), 'hex'))
}
