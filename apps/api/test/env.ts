/** เทสใช้ฐานข้อมูลแยก (ชื่อลงท้าย _test) เพราะล้างตารางทุกครั้ง */
export function testDatabaseUrl() {
  const url = new URL(process.env.DATABASE_URL ?? '')
  if (!url.pathname.endsWith('_test')) url.pathname += '_test'
  return url.toString()
}
