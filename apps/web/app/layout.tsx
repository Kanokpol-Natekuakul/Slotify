import { CalendarClock } from 'lucide-react'
import type { Metadata } from 'next'
import { IBM_Plex_Sans_Thai, Inter } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import { LogoutButton } from '../components/logout-button'
import { ThemeToggle } from '../components/theme-toggle'
import { currentUser } from '../lib/api'
import './globals.css'

const latin = Inter({ subsets: ['latin'], variable: '--font-latin' })
const thai = IBM_Plex_Sans_Thai({ subsets: ['thai'], weight: ['400', '500', '600', '700'], variable: '--font-thai' })

export const metadata: Metadata = { title: 'Slotify' }

// ต้องรันก่อนวาดหน้า ไม่อย่างนั้นผู้ใช้โหมดมืดจะเห็นจอสว่างวาบ
const applyTheme = `if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark'`

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser().catch((error: unknown) => {
    // error ภายในของ Next ต้องปล่อยผ่าน
    if (error instanceof Error && 'digest' in error) throw error
    return null
  })

  return (
    <html lang="th" className={`${latin.variable} ${thai.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body>
        <header className="border-b border-line bg-surface">
          <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold text-ink no-underline">
              <CalendarClock className="size-5 text-brand" />
              Slotify
            </Link>
            <nav className="flex flex-wrap items-center gap-4 text-sm font-medium">
              {user ? (
                <>
                  <Link href="/resources">ห้องและอุปกรณ์</Link>
                  <Link href="/bookings">การจองของฉัน</Link>
                  {user.role !== 'member' && <Link href="/staff">หน้าร้าน</Link>}
                  {user.role === 'admin' && <Link href="/admin">จัดการ</Link>}
                  <span className="muted hidden md:inline">
                    {user.name} ({user.role})
                  </span>
                  <ThemeToggle />
                  <LogoutButton />
                </>
              ) : (
                <>
                  <ThemeToggle />
                  <Link href="/login">เข้าสู่ระบบ</Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-[1200px] px-4 pt-6 pb-28 lg:pb-12">{children}</main>
        <Toaster position="top-center" richColors />
      </body>
    </html>
  )
}
