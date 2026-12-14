import { redirect } from 'next/navigation'

// ลิงก์ชำระเงินจาก gateway ชี้มาที่นี่ หน้าจริงรวมอยู่กับรายละเอียดการจอง
export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  redirect(`/bookings/${(await params).id}`)
}
