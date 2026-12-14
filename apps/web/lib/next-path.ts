/** ปลายทางหลัง login ต้องเป็น path ในเว็บเราเท่านั้น ไม่อย่างนั้นลิงก์ login พาไปเว็บอื่นได้ */
export function safeNext(next: string | undefined) {
  const here = 'http://slotify.invalid'
  // ให้ URL ตีความแบบเดียวกับ browser แล้วดูว่ายังอยู่เว็บเดิมไหม
  const url = next?.startsWith('/') ? URL.parse(next, here) : null
  if (!url || url.origin !== here || url.pathname.startsWith('//')) return '/resources'
  return url.pathname + url.search
}
