'use client'

import { CalendarRange, ChartColumn, DoorOpen, Receipt, Store, Tags, Users } from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const staffLinks = [
  { href: '/staff', label: 'คิวรายวัน', icon: CalendarRange },
  { href: '/staff/revenue', label: 'รายรับ', icon: ChartColumn },
]
const adminLinks = [
  { href: '/admin', label: 'ห้องและอุปกรณ์', icon: DoorOpen },
  { href: '/admin/rates', label: 'กฎราคา', icon: Tags },
  { href: '/admin/invoices', label: 'บิลและการชำระเงิน', icon: Receipt },
  { href: '/admin/users', label: 'ผู้ใช้', icon: Users },
]

export function SideNav({ admin }: { admin: boolean }) {
  const path = usePathname()
  const links = [...staffLinks, ...(admin ? adminLinks : []), { href: '/resources', label: 'หน้าจองของลูกค้า', icon: Store }]

  return (
    <nav className="flex gap-1 overflow-x-auto text-sm font-medium lg:flex-col" aria-label="เมนูหลังร้าน">
      {links.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? 'page' : undefined}
          className={`flex items-center gap-2 rounded-lg px-3 py-2 whitespace-nowrap no-underline ${path === href ? 'bg-info-bg text-info' : 'text-soft hover:bg-done-bg'}`}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
    </nav>
  )
}
