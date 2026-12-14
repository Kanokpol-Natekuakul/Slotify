import { bangkokTime, formatBaht, formatMinute, resource, resourceTypes } from '@slotify/shared'
import { Zap } from 'lucide-react'
import Link from 'next/link'
import { Mascot } from '../../../components/mascot'
import { photoUrl } from '../../../lib/photo'
import { apiGet, currentUser } from '../../../lib/api'
import { availability, myBookings, roomDay, typeInfo } from '../../../lib/rooms'
import { toneClass } from '../../../lib/status'
import { pickDate, today } from '../../../lib/time'

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ date?: string; type?: string }> }) {
  const query = await searchParams
  const date = pickDate(query.date)
  const type = resourceTypes.find((t) => t === query.type)
  const [all, mine, user] = await Promise.all([apiGet('/api/resources', (data) => resource.array().parse(data)), myBookings(), currentUser()])
  const rooms = type ? all.filter((r) => r.type === type) : all
  const nowMinute = Math.floor((Date.now() - bangkokTime(date, 0).getTime()) / 60_000)
  const cards = await Promise.all(rooms.map(async (room) => ({ room, day: await roomDay(room, date, mine) })))

  const filterLink = (value?: string) => `/resources?date=${date}${value ? `&type=${value}` : ''}`
  const chip = (active: boolean) => `btn text-sm ${active ? 'btn-primary' : ''}`

  return (
    <>
      {!user && (
        <div className="card mb-5 flex items-center gap-4">
          <Mascot className="size-24 shrink-0" />
          <div>
            <p className="text-lg font-semibold">สวัสดี เราชื่อน้องสล็อต</p>
            <p className="muted">เลือกห้องและดูราคาได้เลย ค่อยเข้าสู่ระบบตอนจะจอง</p>
          </div>
        </div>
      )}
      <h1>ห้องและอุปกรณ์</h1>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Link className={chip(!type)} href={filterLink()}>
            ทั้งหมด
          </Link>
          {resourceTypes.map((t) => (
            <Link key={t} className={chip(type === t)} href={filterLink(t)}>
              {typeInfo[t].label}
            </Link>
          ))}
        </div>
        <form className="flex items-center gap-2" method="get">
          {type && <input type="hidden" name="type" value={type} />}
          <input type="date" name="date" defaultValue={date} key={date} min={today()} aria-label="วันที่ต้องการจอง" />
          <button className="btn text-sm">ดูวันที่เลือก</button>
        </form>
      </div>

      {cards.length === 0 && <p className="card muted">ยังไม่มีรายการในประเภทนี้</p>}
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {cards.map(({ room, day }) => {
          const { icon: Icon, label } = typeInfo[room.type]
          const status = availability(room, day, nowMinute)
          const peak = day.prices.some((p) => p.hourlyRate > room.baseHourlyRate)
          return (
            <li key={room.id}>
              <Link href={`/resources/${room.id}?date=${date}`} className="card flex h-full flex-col gap-3 text-ink no-underline transition-colors hover:border-brand">
                {photoUrl(room) ? (
                  <img src={photoUrl(room)} alt="" className="h-36 w-full rounded-lg object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-36 items-center justify-center rounded-lg bg-done-bg text-soft">
                    <Icon className="size-10" strokeWidth={1.5} />
                  </div>
                )}
                <div>
                  <p className="font-semibold">{room.name}</p>
                  <p className="muted text-sm">
                    {label}, เปิด {formatMinute(room.openMinute)} - {formatMinute(room.closeMinute)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className={`badge ${toneClass[status.free ? 'ok' : 'done']}`}>{status.text}</span>
                  {peak && (
                    <span className={`badge ${toneClass.warn}`}>
                      <Zap className="size-3" /> มีช่วง Peak
                    </span>
                  )}
                </div>
                <p className="tabular mt-auto text-sm">
                  เริ่มต้น <strong className="text-lg">{formatBaht(room.baseHourlyRate)}</strong> ต่อชั่วโมง
                </p>
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
