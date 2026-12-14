'use client'

import type { AdminResource } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { apiSend } from '../../lib/client'
import { TimeSelect } from './time-select'

export function ResourceForm({ resource }: { resource?: AdminResource }) {
  const router = useRouter()
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const body = {
      name: data.get('name'),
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
      else {
        await apiSend('POST', '/api/admin/resources', body)
        form.reset()
      }
      setMessage('บันทึกแล้ว')
      router.refresh()
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <form className="stack card" onSubmit={submit}>
      <h2>{resource ? resource.name : 'เพิ่มห้อง'}</h2>
      <label>
        ชื่อ
        <input name="name" required defaultValue={resource?.name} />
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
      <label>
        <span>
          <input name="isActive" type="checkbox" defaultChecked={resource?.isActive ?? true} /> เปิดให้จอง
        </span>
      </label>
      {message && <p className="muted">{message}</p>}
      <button>บันทึก</button>
    </form>
  )
}
