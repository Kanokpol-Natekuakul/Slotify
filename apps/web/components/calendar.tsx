import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

const monthName = new Intl.DateTimeFormat('th-TH', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const iso = (at: Date) => at.toISOString().slice(0, 10)

/** ปฏิทินรายเดือน คิดเป็น UTC ล้วนเพราะใช้แค่วันที่ */
export function Calendar({ selected, min, path }: { selected: string; min: string; path: string }) {
  const [year, month] = selected.split('-').map(Number) as [number, number]
  const first = new Date(Date.UTC(year, month - 1, 1))
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const previousEnd = iso(new Date(Date.UTC(year, month - 1, 0)))
  const next = iso(new Date(Date.UTC(year, month, 1)))
  const href = (date: string) => `${path}?date=${date}`

  return (
    <div className="card w-full max-w-sm">
      <div className="mb-2 flex items-center justify-between">
        {previousEnd >= min ? (
          <Link className="btn" href={href(previousEnd)} scroll={false} aria-label="เดือนก่อน">
            <ChevronLeft className="size-4" />
          </Link>
        ) : (
          <span className="w-9" />
        )}
        <strong>{monthName.format(first)}</strong>
        <Link className="btn" href={href(next)} scroll={false} aria-label="เดือนถัดไป">
          <ChevronRight className="size-4" />
        </Link>
      </div>
      <div className="tabular grid grid-cols-7 gap-1 text-center text-sm">
        {['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map((d) => (
          <span key={d} className="muted text-xs">
            {d}
          </span>
        ))}
        {Array.from({ length: first.getUTCDay() }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length }, (_, i) => {
          const date = iso(new Date(Date.UTC(year, month - 1, i + 1)))
          if (date < min) return <span key={date} className="muted py-1 opacity-40">{i + 1}</span>
          return (
            <Link
              key={date}
              href={href(date)}
              scroll={false}
              aria-current={date === selected ? 'date' : undefined}
              className={`rounded-md py-1 no-underline ${date === selected ? 'bg-brand text-white' : 'text-ink hover:bg-done-bg'}`}
            >
              {i + 1}
            </Link>
          )
        })}
      </div>
    </div>
  )
}
