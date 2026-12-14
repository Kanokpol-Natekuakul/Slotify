'use client'

import { formatBaht, type RevenueDay } from '@slotify/shared'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export function RevenueChart({ days }: { days: RevenueDay[] }) {
  return (
    <div className="h-64" role="img" aria-label="กราฟแท่งรายรับสุทธิรายวัน ตัวเลขดูได้ในตารางด้านล่าง">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={days} margin={{ left: 8 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" />
          <XAxis dataKey="date" tickFormatter={(d: string) => `${d.slice(8)}/${d.slice(5, 7)}`} stroke="var(--soft)" fontSize={12} tickLine={false} />
          <YAxis tickFormatter={(v: number) => (v / 100).toLocaleString('th-TH')} stroke="var(--soft)" fontSize={12} width={56} tickLine={false} axisLine={false} />
          <Tooltip
            formatter={(value) => [formatBaht(Number(value)), 'สุทธิ']}
            cursor={{ fill: 'var(--done-bg)' }}
            contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)' }}
            itemStyle={{ color: 'var(--ink)' }}
          />
          <Bar dataKey="net" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
