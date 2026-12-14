export const FREE_CANCEL_HOURS = 24
export const LATE_CANCEL_PENALTY_PERCENT = 50
/** การจองที่ยังไม่จ่ายซึ่ง member คนหนึ่งถือได้พร้อมกัน กันคนกันคิวไว้โดยไม่จ่าย */
export const MAX_PENDING_PER_MEMBER = 3

/** ค่าปรับเมื่อเจ้าของยกเลิกการจองที่จ่ายแล้ว การจองที่ยังไม่จ่ายยกเลิกฟรีเสมอ */
export function cancellationPenalty(total: number, startsAt: Date, now: Date) {
  const hoursLeft = (startsAt.getTime() - now.getTime()) / 3_600_000
  return hoursLeft >= FREE_CANCEL_HOURS ? 0 : Math.round((total * LATE_CANCEL_PENALTY_PERCENT) / 100)
}
