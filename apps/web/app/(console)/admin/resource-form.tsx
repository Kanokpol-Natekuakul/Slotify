'use client'

import type { AdminResource } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../../../lib/client'
import { PhotoField } from './photo-field'
import { TimeSelect } from './time-select'

export function ResourceForm({ resource, onSaved }: { resource?: AdminResource; onSaved: () => void }) {
  const router = useRouter()
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body = {
      name: data.get('name'),
      type: data.get('type'),
      description: data.get('description'),
      // ฟอร์มรับเป็นบาท ระบบเก็บเป็นสตางค์
      baseHourlyRate: Math.round(Number(data.get('baht')) * 100),
      bufferMinutes: Number(data.get('bufferMinutes')),
      openMinute: Number(data.get('openMinute')),
      closeMinute: Number(data.get('closeMinute')),
      isActive: data.get('isActive') === 'on',
    }
    try {
      if (resource) await apiSend('PUT', `/api/admin/resources/${resource.id}`, body)
      else await apiSend('POST', '/api/admin/resources', body)
      toast.success('บันทึกแล้ว')
      router.refresh()
      onSaved()
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <div className="grid gap-3">
      {resource && <PhotoField resource={resource} />}
    <form className="grid gap-3" onSubmit={submit}>
      <label>
        ชื่อ
        <input name="name" required defaultValue={resource?.name} />
      </label>
      <label>
        ประเภท
        <select name="type" defaultValue={resource?.type ?? 'ROOM'}>
          <option value="ROOM">ห้องกิจกรรม</option>
          <option value="MEETING">ห้องประชุม</option>
          <option value="EQUIPMENT">อุปกรณ์</option>
        </select>
      </label>
      <label>
        รายละเอียด
        <input name="description" defaultValue={resource?.description} />
      </label>
      <label>
        บาทต่อชั่วโมง
        <input name="baht" type="number" min={0} step="0.01" required defaultValue={resource && resource.baseHourlyRate / 100} />
      </label>
      <label>
        พักหลังใช้ (นาที)
        <input name="bufferMinutes" type="number" min={0} required defaultValue={resource?.bufferMinutes ?? 0} />
      </label>
      <TimeSelect name="openMinute" label="เปิด" defaultValue={resource?.openMinute ?? 540} />
      <TimeSelect name="closeMinute" label="ปิด" defaultValue={resource?.closeMinute ?? 1080} />
      <label className="flex items-center gap-2">
        <input name="isActive" type="checkbox" defaultChecked={resource?.isActive ?? true} /> เปิดให้จอง
      </label>
      {message && <p className="error">{message}</p>}
      <button className="btn btn-primary">บันทึก</button>
    </form>
    </div>
  )
}
