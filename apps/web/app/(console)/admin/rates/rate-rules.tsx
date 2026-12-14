'use client'

import { bangkokTime, formatBaht, formatMinute, priceBooking, rateRuleInput, type AdminResource, type RateRule } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { apiSend } from '../../../../lib/client'
import { span } from '../../../../lib/time'
import { TimeSelect } from '../time-select'

const DAYS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส']

interface Draft {
  resourceId: string
  name: string
  days: number[]
  startMinute: number
  endMinute: number
  kind: RateRule['kind']
  amount: string
  priority: number
}

const empty: Draft = { resourceId: '', name: '', days: [], startMinute: 1080, endMinute: 1320, kind: 'MULTIPLIER', amount: '150', priority: 0 }

const toRule = (d: Draft) => ({
  resourceId: d.resourceId || null,
  name: d.name || 'กฎที่กำลังร่าง',
  daysOfWeek: d.days,
  startMinute: d.startMinute,
  endMinute: d.endMinute,
  kind: d.kind,
  value: Math.round(d.kind === 'FIXED_RATE' ? Number(d.amount) * 100 : Number(d.amount)),
  priority: d.priority,
})

export function RateRules({ rules, resources, today }: { rules: RateRule[]; resources: AdminResource[]; today: string }) {
  const router = useRouter()
  const [draft, setDraft] = useState(empty)
  const [trial, setTrial] = useState({ roomId: resources[0]?.id ?? '', date: today, start: 1020, end: 1200 })
  const [includeDraft, setIncludeDraft] = useState(true)
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft((d) => ({ ...d, [key]: value }))

  async function run(work: () => Promise<unknown>, done: string) {
    try {
      await work()
      toast.success(done)
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  function add(event: FormEvent) {
    event.preventDefault()
    if (draft.days.length === 0) return void toast.error('เลือกอย่างน้อยหนึ่งวัน')
    void run(async () => {
      await apiSend('POST', '/api/admin/rate-rules', toRule(draft))
      setDraft(empty)
    }, 'เพิ่มกฎแล้ว')
  }

  const room = resources.find((r) => r.id === trial.roomId)
  const draftRule = rateRuleInput.safeParse(toRule(draft))
  const applied = [
    ...rules,
    // ใช้ฟังก์ชันคิดราคาตัวเดียวกับ server ดูผลได้ก่อนบันทึก
    ...(includeDraft && draftRule.success ? [{ ...draftRule.data, id: 'draft' }] : []),
  ].filter((r) => r.resourceId === null || r.resourceId === trial.roomId)
  const result =
    room && trial.end > trial.start && trial.date
      ? priceBooking(room.baseHourlyRate, applied, bangkokTime(trial.date, trial.start), bangkokTime(trial.date, trial.end))
      : undefined

  return (
    <>
      <h1>กฎราคา</h1>
      <div className="card mb-6 overflow-x-auto p-0">
        <table className="w-full whitespace-nowrap">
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
                <td className="font-medium">{r.name}</td>
                <td>{resources.find((x) => x.id === r.resourceId)?.name ?? 'ทุกห้อง'}</td>
                <td>{r.daysOfWeek.map((d) => DAYS[d]).join(' ')}</td>
                <td>
                  {formatMinute(r.startMinute)} - {formatMinute(r.endMinute)}
                </td>
                <td>{r.kind === 'FIXED_RATE' ? `${formatBaht(r.value)}/ชม.` : `${r.value / 100} เท่า`}</td>
                <td>{r.priority}</td>
                <td>
                  <button type="button" className="btn text-sm text-bad" onClick={() => run(() => apiSend('DELETE', `/api/admin/rate-rules/${r.id}`), 'ลบกฎแล้ว')}>
                    ลบ
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        <form className="card grid grid-cols-[minmax(0,1fr)] gap-3" onSubmit={add}>
          <h2 className="m-0">เพิ่มกฎ</h2>
          <label>
            ชื่อ
            <input required value={draft.name} onChange={(e) => set('name', e.target.value)} />
          </label>
          <label>
            ห้อง
            <select value={draft.resourceId} onChange={(e) => set('resourceId', e.target.value)}>
              <option value="">ทุกห้อง</option>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="flex flex-wrap gap-3">
            {DAYS.map((day, i) => (
              <label key={day} className="flex items-center gap-1">
                <input type="checkbox" checked={draft.days.includes(i)} onChange={(e) => set('days', e.target.checked ? [...draft.days, i].sort() : draft.days.filter((d) => d !== i))} />
                {day}
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-2 gap-3 [&>label]:min-w-0">
            <TimeSelect label="ตั้งแต่" value={draft.startMinute} onChange={(v) => set('startMinute', v)} />
            <TimeSelect label="ถึง" value={draft.endMinute} onChange={(v) => set('endMinute', v)} />
            <label>
              แบบ
              <select value={draft.kind} onChange={(e) => set('kind', e.target.value as Draft['kind'])}>
                <option value="MULTIPLIER">เปอร์เซ็นต์ของราคาปกติ</option>
                <option value="FIXED_RATE">บาทต่อชั่วโมง</option>
              </select>
            </label>
            <label>
              ค่า
              <input type="number" min={0} required value={draft.amount} onChange={(e) => set('amount', e.target.value)} />
            </label>
            <label>
              ลำดับความสำคัญ
              <input type="number" min={0} required value={draft.priority} onChange={(e) => set('priority', Number(e.target.value))} />
            </label>
          </div>
          <button className="btn btn-primary">บันทึกกฎ</button>
        </form>

        <section className="card grid grid-cols-[minmax(0,1fr)] gap-3" aria-live="polite">
          <h2 className="m-0">ตัวจำลองราคา</h2>
          <label>
            ห้องที่ลอง
            <select value={trial.roomId} onChange={(e) => setTrial({ ...trial, roomId: e.target.value })}>
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            วันที่
            <input type="date" value={trial.date} onChange={(e) => setTrial({ ...trial, date: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-3 [&>label]:min-w-0">
            <TimeSelect label="เริ่ม" value={trial.start} onChange={(start) => setTrial({ ...trial, start })} />
            <TimeSelect label="จบ" value={trial.end} onChange={(end) => setTrial({ ...trial, end })} />
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={includeDraft} onChange={(e) => setIncludeDraft(e.target.checked)} />
            รวมกฎที่กำลังร่างอยู่ {!draftRule.success && <span className="muted text-sm">(ยังกรอกไม่ครบ)</span>}
          </label>
          {result ? (
            <ul className="tabular space-y-1">
              {result.lines.map((line) => (
                <li key={line.startsAt} className="flex justify-between gap-3">
                  <span>
                    {span(line.startsAt, line.endsAt)} {line.label}
                  </span>
                  <span>{formatBaht(line.amount)}</span>
                </li>
              ))}
              <li className="flex justify-between border-t border-line pt-2 font-semibold">
                <span>รวม</span>
                <span>{formatBaht(result.total)}</span>
              </li>
            </ul>
          ) : (
            <p className="muted">เลือกเวลาจบให้หลังเวลาเริ่ม</p>
          )}
        </section>
      </div>
    </>
  )
}
