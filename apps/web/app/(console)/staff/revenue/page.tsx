import { bangkokDate, bangkokTime, formatBaht, revenueDay } from '@slotify/shared'
import { apiGet } from '../../../../lib/api'
import { today } from '../../../../lib/time'
import { RevenueChart } from './chart'

export default async function RevenuePage() {
  const rows = await apiGet('/api/staff/revenue', (d) => revenueDay.array().parse(d))
  // API ส่งเฉพาะวันที่มีเงินเข้าออก กราฟต้องมีครบ 30 วันไม่อย่างนั้นแกนเวลาเพี้ยน
  const byDate = new Map(rows.map((r) => [r.date, r]))
  const days = Array.from({ length: 30 }, (_, i) => {
    const date = bangkokDate(bangkokTime(today(), (i - 29) * 1440))
    return byDate.get(date) ?? { date, charged: 0, refunded: 0, net: 0 }
  })
  const total = (key: 'charged' | 'refunded' | 'net') => days.reduce((sum, d) => sum + d[key], 0)

  return (
    <>
      <h1>รายรับ 30 วันล่าสุด</h1>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {(
          [
            ['รับ', total('charged')],
            ['คืน', total('refunded')],
            ['สุทธิ', total('net')],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="card">
            <p className="muted text-sm">{label}</p>
            <p className="tabular text-2xl font-bold">{formatBaht(value)}</p>
          </div>
        ))}
      </div>
      <div className="card mb-4">
        <h2 className="mt-0">สุทธิรายวัน</h2>
        <RevenueChart days={days} />
      </div>
      {rows.length > 0 && (
        <div className="card overflow-x-auto p-0">
          <table className="w-full">
            <thead>
              <tr>
                <th>วันที่</th>
                <th>รับ</th>
                <th>คืน</th>
                <th>สุทธิ</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((day) => (
                <tr key={day.date}>
                  <td>{day.date}</td>
                  <td>{formatBaht(day.charged)}</td>
                  <td>{formatBaht(day.refunded)}</td>
                  <td>{formatBaht(day.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
