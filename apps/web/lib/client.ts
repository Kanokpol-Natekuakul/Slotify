import { errorResponse } from '@slotify/shared'

/** ข้อความจาก API เป็นภาษาอังกฤษสำหรับ client ทุกชนิด หน้าเว็บแปลเฉพาะรหัสที่ผู้ใช้เจอได้ */
const messages: Record<string, string> = {
  SLOT_TAKEN: 'ขออภัย ช่วงเวลานี้เพิ่งถูกจองไปเมื่อสักครู่ กรุณาเลือกช่วงเวลาใหม่',
  OUTSIDE_CHECK_IN_WINDOW: 'ยังไม่ถึงหรือเลยช่วงเวลาเช็คอินแล้ว',
  INVALID_TRANSITION: 'สถานะของการจองเปลี่ยนไปแล้ว รีเฟรชแล้วลองใหม่',
  LAST_ADMIN: 'ต้องมีผู้ดูแลระบบอย่างน้อยหนึ่งคน',
  PRICE_CHANGED: 'เวลาใหม่ราคาไม่เท่าเดิม ถ้าต้องการเวลานี้ให้ยกเลิกแล้วจองใหม่',
  RESCHEDULE_TOO_LATE: 'ใกล้ถึงเวลาจองแล้ว เลื่อนไม่ได้',
  BAD_IMAGE: 'รองรับเฉพาะรูป JPEG, PNG หรือ WebP',
  NAME_TAKEN: 'ชื่อนี้ถูกใช้แล้ว',
  NOT_PAYABLE: 'รายการนี้ชำระเงินไม่ได้แล้ว',
  ALREADY_STARTED: 'การจองนี้เริ่มไปแล้ว ยกเลิกไม่ได้',
  TOO_MANY_PENDING: 'คุณมีรายการรอจ่ายครบ 3 รายการแล้ว จ่ายหรือยกเลิกก่อนจองเพิ่ม',
  BAD_CREDENTIALS: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  TOO_MANY_ATTEMPTS: 'ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่',
  LOGIN_UNAVAILABLE: 'ตอนนี้เข้าสู่ระบบไม่ได้ ลองใหม่ในอีกสักครู่',
  TOO_MANY_SIGNUPS: 'มีคนสมัครเยอะมากตอนนี้ ลองใหม่ในอีกสักครู่',
  REGISTER_UNAVAILABLE: 'ตอนนี้สมัครไม่ได้ ลองใหม่ในอีกสักครู่',
  EMAIL_TAKEN: 'อีเมลนี้สมัครไว้แล้ว',
}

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
    if (!parsed.success) throw new Error(`คำขอล้มเหลว (${res.status})`)
    throw new Error(messages[parsed.data.error.code] ?? parsed.data.error.message)
  }
  return data
}
