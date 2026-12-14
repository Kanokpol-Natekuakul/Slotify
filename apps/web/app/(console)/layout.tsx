import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { Brand } from '../../components/brand'
import { LogoutButton } from '../../components/logout-button'
import { SideNav } from '../../components/side-nav'
import { ThemeToggle } from '../../components/theme-toggle'
import { currentUser } from '../../lib/api'

export default async function ConsoleLayout({ children }: { children: ReactNode }) {
  const user = await currentUser()
  if (!user) redirect('/login')
  // แค่ซ่อนหน้า การตรวจสิทธิ์จริงอยู่ที่ API
  if (user.role === 'member') notFound()

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="flex flex-col gap-3 border-b border-line bg-surface p-3 lg:sticky lg:top-0 lg:h-screen lg:border-r lg:border-b-0">
        <Brand />
        <SideNav admin={user.role === 'admin'} />
        <div className="flex flex-wrap items-center gap-2 text-sm lg:mt-auto">
          <Link href="/account" className="muted mr-auto">
            {user.name} ({user.role})
          </Link>
          <ThemeToggle />
          <LogoutButton />
        </div>
      </aside>
      <main className="min-w-0 p-4 lg:p-6">{children}</main>
    </div>
  )
}
