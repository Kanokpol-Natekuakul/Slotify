'use client'

import type { AdminResource } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../../../lib/client'
import { photoUrl } from '../../../lib/photo'

/** ย่อในเบราว์เซอร์ก่อนส่ง รูปจากมือถือใหญ่เกินเพดานเกือบทุกใบ และที่เก็บฟรีมีจำกัด */
async function shrink(file: File) {
  const image = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / image.width)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')!
  // JPEG ไม่มีความโปร่งใส ถ้าไม่ถมพื้นก่อน ส่วนโปร่งใสจะกลายเป็นสีดำ
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('อ่านรูปไม่ได้'))), 'image/jpeg', 0.82))
}

export function PhotoField({ resource }: { resource: AdminResource }) {
  const router = useRouter()
  const [url, setUrl] = useState(photoUrl(resource))
  const [busy, setBusy] = useState(false)
  const path = `/api/admin/resources/${resource.id}/photo`

  async function upload(file: File) {
    setBusy(true)
    try {
      const blob = await shrink(file).catch(() => {
        throw new Error('อ่านไฟล์นี้เป็นรูปไม่ได้')
      })
      const res = await fetch(path, { method: 'PUT', headers: { 'content-type': blob.type }, body: blob })
      if (!res.ok) throw new Error(`อัปโหลดไม่สำเร็จ (${res.status})`)
      setUrl(`/api/resources/${resource.id}/photo?v=${Date.now()}`)
      toast.success('อัปโหลดรูปแล้ว')
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    }
    setBusy(false)
  }

  async function remove() {
    try {
      await apiSend('DELETE', path)
      setUrl(undefined)
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  return (
    <div className="space-y-2">
      {url && <img src={url} alt={`รูปของ ${resource.name}`} className="h-36 w-full rounded-lg object-cover" />}
      <label>
        รูปห้อง
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
      </label>
      {url && (
        <button type="button" className="btn text-sm text-bad" onClick={remove}>
          ลบรูป
        </button>
      )}
    </div>
  )
}
