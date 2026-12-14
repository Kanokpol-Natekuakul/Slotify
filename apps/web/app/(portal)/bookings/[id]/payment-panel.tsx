'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../../../../lib/client'

export function PaymentPanel({ bookingId, dueAt }: { bookingId: string; dueAt: string }) {
  const router = useRouter()
  // เวลาของเครื่องผู้ใช้รู้ได้หลัง mount เท่านั้น
  const [left, setLeft] = useState<number>()
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((Date.parse(dueAt) - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 1000)
    return () => clearInterval(timer)
  }, [dueAt])

  const over = left === 0
  useEffect(() => {
    // สถานะจริงเป็นของ server หน้าเว็บแค่ขอข้อมูลใหม่
    if (over) router.refresh()
  }, [over, router])

  async function pay() {
    setBusy(true)
    try {
      await apiSend('POST', `/api/mock-gateway/${bookingId}/pay`)
      toast.success('ชำระเงินสำเร็จ')
    } catch (e) {
      toast.error((e as Error).message)
    }
    setBusy(false)
    router.refresh()
  }

  return (
    <div className="space-y-3">
      <p className="tabular rounded-lg bg-warn-bg px-4 py-3 text-warn" role="timer">
        {over ? 'หมดเวลาชำระเงินแล้ว' : 'เหลือเวลาชำระ'}
        <strong className="ml-2 text-2xl">{left === undefined ? '--:--' : `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`}</strong>
      </p>
      <button type="button" className="btn btn-primary w-full" disabled={busy || over} onClick={pay}>
        ชำระเงิน (จำลอง)
      </button>
      <p className="muted text-sm">หน้านี้จำลอง payment gateway ไม่มีการตัดเงินจริง</p>
    </div>
  )
}
