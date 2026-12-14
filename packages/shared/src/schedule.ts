/** ช่วงเวลาเป็นนาทีนับจากเที่ยงคืนของวันที่กำลังดู */
export interface Span {
  from: number
  to: number
}

/**
 * ตรงกับที่ server ตรวจ: อยู่ในเวลาเปิด ยังไม่ผ่านไป และช่วงที่จองรวมเวลาเตรียมห้องหลังจบ
 * ต้องไม่ทับช่วงที่ไม่ว่าง `to` ของช่วงที่ไม่ว่างรวมเวลาเตรียมห้องของการจองนั้นแล้ว
 */
export const canBook = (
  start: number,
  end: number,
  room: { openMinute: number; closeMinute: number; bufferMinutes: number },
  taken: Span[],
  nowMinute: number,
) =>
  start >= room.openMinute &&
  end <= room.closeMinute &&
  end > start &&
  start > nowMinute &&
  taken.every((t) => end + room.bufferMinutes <= t.from || start >= t.to)
