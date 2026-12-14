import { CalendarClock } from 'lucide-react'
import Link from 'next/link'

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 text-lg font-bold text-ink no-underline">
      <CalendarClock className="size-5 text-brand" />
      Slotify
    </Link>
  )
}
