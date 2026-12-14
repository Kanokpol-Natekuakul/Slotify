import Link from 'next/link'
import type { ReactNode } from 'react'
import { Brand } from '../../components/brand'
import { LogoutButton } from '../../components/logout-button'
import { ThemeToggle } from '../../components/theme-toggle'
import { currentUser } from '../../lib/api'

export default async function PortalLayout({ children }: { children: ReactNode }) {
  const user = await currentUser().catch((error: unknown) => {
    // error ภายในของ Next ต้องปล่อยผ่าน
    if (error instanceof Error && 'digest' in error) throw error
    return null
  })

  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Brand />
          <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
            {user ? (
              <>
                <Link href="/resources">ห้องและอุปกรณ์</Link>
                <Link href="/bookings">การจองของฉัน</Link>
                {user.role !== 'member' && <Link href="/staff">หลังร้าน</Link>}
                <span className="muted hidden md:inline">
                  {user.name} ({user.role})
                </span>
                <ThemeToggle />
                <LogoutButton />
              </>
            ) : (
              <>
                <Link href="/resources">ห้องและอุปกรณ์</Link>
                <ThemeToggle />
                <Link href="/login">เข้าสู่ระบบ</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 pt-6 pb-28 lg:pb-12">{children}</main>
    </>
  )
}
