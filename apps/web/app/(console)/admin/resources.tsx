'use client'

import { formatBaht, formatMinute, type AdminResource } from '@slotify/shared'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Modal } from '../../../components/modal'
import { toneClass } from '../../../lib/status'
import { ResourceForm } from './resource-form'

const types = { ROOM: 'ห้องกิจกรรม', MEETING: 'ห้องประชุม', EQUIPMENT: 'อุปกรณ์' }

export function Resources({ resources }: { resources: AdminResource[] }) {
  const [editing, setEditing] = useState<AdminResource | 'new'>()

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="mb-0">ห้องและอุปกรณ์</h1>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          <Plus className="size-4" /> เพิ่มห้อง
        </button>
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full whitespace-nowrap">
          <thead>
            <tr>
              <th>ชื่อ</th>
              <th>ประเภท</th>
              <th>ต่อชั่วโมง</th>
              <th>เตรียมห้อง</th>
              <th>เวลาเปิด</th>
              <th>สถานะ</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {resources.map((r) => (
              <tr key={r.id}>
                <td className="font-medium">{r.name}</td>
                <td>{types[r.type]}</td>
                <td>{formatBaht(r.baseHourlyRate)}</td>
                <td>{r.bufferMinutes} นาที</td>
                <td>
                  {formatMinute(r.openMinute)} - {formatMinute(r.closeMinute)}
                </td>
                <td>
                  <span className={`badge ${toneClass[r.isActive ? 'ok' : 'done']}`}>{r.isActive ? 'เปิดให้จอง' : 'ปิด'}</span>
                </td>
                <td>
                  <button type="button" className="btn text-sm" onClick={() => setEditing(r)}>
                    แก้ไข
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal title={editing === 'new' ? 'เพิ่มห้อง' : (editing?.name ?? '')} open={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing && <ResourceForm resource={editing === 'new' ? undefined : editing} onSaved={() => setEditing(undefined)} />}
      </Modal>
    </>
  )
}
