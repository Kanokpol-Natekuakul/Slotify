'use client'

import type { AdminUser } from '@slotify/shared'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { apiSend } from '../../../../lib/client'
import { dayShort } from '../../../../lib/time'

const roles = { member: 'ลูกค้า', staff: 'พนักงาน', admin: 'ผู้ดูแล' }

export function UserTable({ users, meId }: { users: AdminUser[]; meId: string }) {
  const router = useRouter()

  async function change(user: AdminUser, role: string) {
    const warning = user.id === meId ? 'คุณกำลังลดสิทธิ์ของตัวเอง จะเข้าหน้านี้ไม่ได้อีก ทำต่อไหม' : `เปลี่ยน ${user.email} เป็น${roles[role as AdminUser['role']]}?`
    if (!window.confirm(warning)) return router.refresh()
    try {
      await apiSend('PATCH', `/api/admin/users/${user.id}`, { role })
      toast.success('เปลี่ยนสิทธิ์แล้ว')
    } catch (e) {
      toast.error((e as Error).message)
    }
    router.refresh()
  }

  return (
    <>
      <h1>ผู้ใช้</h1>
      <p className="muted mb-4 text-sm">ให้พนักงานสมัครสมาชิกเองก่อน แล้วเปลี่ยนสิทธิ์ที่นี่</p>
      <div className="card overflow-x-auto p-0">
        <table className="w-full whitespace-nowrap">
          <thead>
            <tr>
              <th>ชื่อ</th>
              <th>อีเมล</th>
              <th>สมัครเมื่อ</th>
              <th>สิทธิ์</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td className="font-medium">{user.name}</td>
                <td>{user.email}</td>
                <td>{dayShort(user.createdAt)}</td>
                <td>
                  <select key={user.role} defaultValue={user.role} aria-label={`สิทธิ์ของ ${user.email}`} onChange={(e) => change(user, e.target.value)}>
                    {Object.entries(roles).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
