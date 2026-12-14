'use client'

import * as Dialog from '@radix-ui/react-dialog'
import { cancellationPenalty, formatBaht, type Booking } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../lib/client'

/** ค่าปรับคิดด้วยฟังก์ชันเดียวกับ server การจองที่ยังไม่จ่ายยกเลิกฟรี */
function consequence(booking: Booking, now: Date) {
  if (booking.invoice.status !== 'PAID') return 'ยังไม่ได้ชำระเงิน ยกเลิกได้โดยไม่มีค่าใช้จ่าย'
  const fee = cancellationPenalty(booking.invoice.total, new Date(booking.startsAt), now)
  if (fee === 0) return `ยกเลิกตอนนี้ไม่มีค่าธรรมเนียม ระบบจะคืนเงิน ${formatBaht(booking.invoice.total)}`
  return `หากยกเลิกตอนนี้ จะถูกหักค่าธรรมเนียม ${formatBaht(fee)} และคืนเงิน ${formatBaht(booking.invoice.total - fee)}`
}

export function CancelDialog({ booking }: { booking: Booking }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function cancel() {
    setBusy(true)
    try {
      await apiSend('POST', `/api/bookings/${booking.id}/cancel`)
      toast.success('ยกเลิกการจองแล้ว')
    } catch (e) {
      toast.error((e as Error).message)
    }
    setBusy(false)
    setOpen(false)
    router.refresh()
  }

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (next) setMessage(consequence(booking, new Date()))
        setOpen(next)
      }}
    >
      <Dialog.Trigger className="btn text-sm">ยกเลิกการจอง</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-20 bg-black/50" />
        <Dialog.Content className="card fixed top-1/2 left-1/2 z-30 w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 p-5">
          <Dialog.Title className="text-lg font-semibold">ยกเลิกการจอง {booking.resourceName}?</Dialog.Title>
          <Dialog.Description className="tabular my-3">{message}</Dialog.Description>
          <div className="flex justify-end gap-2">
            <Dialog.Close className="btn">เก็บการจองไว้</Dialog.Close>
            <button type="button" className="btn border-bad bg-bad-bg text-bad" disabled={busy} onClick={cancel}>
              ยืนยันยกเลิก
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
