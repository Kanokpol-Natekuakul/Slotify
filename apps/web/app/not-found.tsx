import Link from 'next/link'
import { Brand } from '../components/brand'
import { Mascot } from '../components/mascot'

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md space-y-3 px-4 py-16">
      <Brand />
      <Mascot mood="sleep" className="size-28" />
      <h1>ไม่พบหน้านี้</h1>
      <p className="muted">ลิงก์อาจผิด หรือบัญชีของคุณไม่มีสิทธิ์เปิดหน้านี้</p>
      <Link className="btn btn-primary" href="/">
        กลับหน้าแรก
      </Link>
    </main>
  )
}
