import { bangkokDate, bangkokTime } from '@slotify/shared'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'

const shift = (date: string, days: number) => bangkokDate(bangkokTime(date, days * 1440))

export function DayNav({ date, path }: { date: string; path: string }) {
  return (
    <form className="flex items-center gap-2" method="get" action={path}>
      <Link className="btn" href={`${path}?date=${shift(date, -1)}`} aria-label="วันก่อน">
        <ChevronLeft className="size-4" />
      </Link>
      <input type="date" name="date" defaultValue={date} key={date} aria-label="วันที่" />
      <button className="btn">ดู</button>
      <Link className="btn" href={`${path}?date=${shift(date, 1)}`} aria-label="วันถัดไป">
        <ChevronRight className="size-4" />
      </Link>
    </form>
  )
}
