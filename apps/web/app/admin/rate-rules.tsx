'use client'

import { formatBaht, formatMinute, type AdminResource, type RateRule } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { apiSend } from '../../lib/client'
import { TimeSelect } from './time-select'

const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

export function RateRules({ rules, resources }: { rules: RateRule[]; resources: AdminResource[] }) {
  const router = useRouter()
  const [error, setError] = useState('')

  async function run(work: () => Promise<unknown>) {
    setError('')
    try {
      await work()
      router.refresh()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const kind = data.get('kind')
    const amount = Number(data.get('amount'))
    void run(() =>
      apiSend('POST', '/api/admin/rate-rules', {
        resourceId: data.get('resourceId') || null,
        name: data.get('name'),
        daysOfWeek: data.getAll('day').map(Number),
        startMinute: Number(data.get('startMinute')),
        endMinute: Number(data.get('endMinute')),
        kind,
        value: Math.round(kind === 'FIXED_RATE' ? amount * 100 : amount),
        priority: Number(data.get('priority')),
      }),
    )
  }

  return (
    <>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>ชื่อ</th>
              <th>ห้อง</th>
              <th>วัน</th>
              <th>เวลา</th>
              <th>อัตรา</th>
              <th>ลำดับ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td>{resources.find((x) => x.id === r.resourceId)?.name ?? 'ทุกห้อง'}</td>
                <td>{r.daysOfWeek.map((d) => DAYS[d]).join(' ')}</td>
                <td>
                  {formatMinute(r.startMinute)} ถึง {formatMinute(r.endMinute)}
                </td>
                <td>{r.kind === 'FIXED_RATE' ? `${formatBaht(r.value)}/ชม.` : `${r.value}%`}</td>
                <td>{r.priority}</td>
                <td>
                  <button type="button" onClick={() => run(() => apiSend('DELETE', `/api/admin/rate-rules/${r.id}`))}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <form className="stack card" onSubmit={submit}>
        <h2>เพิ่มกฎ</h2>
        <label>
          ชื่อ
          <input name="name" required />
        </label>
        <label>
          ห้อง
          <select name="resourceId">
            <option value="">ทุกห้อง</option>
            {resources.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        <div>
          {DAYS.map((day, i) => (
            <span key={day}>
              <input type="checkbox" name="day" value={i} aria-label={day} /> {day}{' '}
            </span>
          ))}
        </div>
        <TimeSelect name="startMinute" label="ตั้งแต่" defaultValue={1080} />
        <TimeSelect name="endMinute" label="ถึง" defaultValue={1440} />
        <label>
          แบบ
          <select name="kind">
            <option value="MULTIPLIER">เปอร์เซ็นต์ของราคาปกติ</option>
            <option value="FIXED_RATE">บาทต่อชั่วโมง</option>
          </select>
        </label>
        <label>
          ค่า
          <input name="amount" type="number" min={0} required />
        </label>
        <label>
          ลำดับความสำคัญ
          <input name="priority" type="number" min={0} defaultValue={0} required />
        </label>
        {error && <p className="error">{error}</p>}
        <button>เพิ่ม</button>
      </form>
    </>
  )
}
