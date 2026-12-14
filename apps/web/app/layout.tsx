import type { Metadata } from 'next'
import { IBM_Plex_Sans_Thai_Looped } from 'next/font/google'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { LogoutButton } from '../components/logout-button'
import { currentUser } from '../lib/api'
import './globals.css'

const font = IBM_Plex_Sans_Thai_Looped({ subsets: ['thai', 'latin'], weight: ['400', '600', '700'], variable: '--font' })

export const metadata: Metadata = { title: 'Slotify' }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser().catch((error: unknown) => {
    // error ภายในของ Next ต้องปล่อยผ่าน
    if (error instanceof Error && 'digest' in error) throw error
    return null
  })

  return (
    <html lang="th" className={font.variable}>
      <body>
        <header>
          <Link href="/" className="brand">
            Slotify
          </Link>
          <nav>
            {user ? (
              <>
                <Link href="/resources">ห้อง</Link>
                <Link href="/bookings">การจองของฉัน</Link>
                {user.role !== 'member' && <Link href="/staff">หน้าร้าน</Link>}
                {user.role === 'admin' && <Link href="/admin">จัดการ</Link>}
                <span className="muted who">
                  {user.name} ({user.role})
                </span>
                <LogoutButton />
              </>
            ) : (
              <Link href="/login">เข้าสู่ระบบ</Link>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  )
}
