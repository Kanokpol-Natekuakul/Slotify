import type { Metadata } from 'next'
import { IBM_Plex_Sans_Thai, Inter } from 'next/font/google'
import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import './globals.css'

const latin = Inter({ subsets: ['latin'], variable: '--font-latin' })
const thai = IBM_Plex_Sans_Thai({ subsets: ['thai'], weight: ['400', '500', '600', '700'], variable: '--font-thai' })

export const metadata: Metadata = { title: 'Slotify' }

// ต้องรันก่อนวาดหน้า ไม่อย่างนั้นผู้ใช้โหมดมืดจะเห็นจอสว่างวาบ
const applyTheme = `if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark'`

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={`${latin.variable} ${thai.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyTheme }} />
      </head>
      <body>
        {process.env.DEMO_BANNER === 'true' && (
          <p className="demo-banner">
            ระบบตัวอย่าง อย่าใส่ข้อมูลจริง การชำระเงินเป็นแบบจำลอง สมัครสมาชิกเพื่อลองจองได้ เปิดครั้งแรกอาจช้าราว 1 นาที
          </p>
        )}
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  )
}
