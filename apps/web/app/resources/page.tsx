import { resource } from '@slotify/shared'
import { pickDate, Schedule } from '../../components/schedule'
import { apiGet } from '../../lib/api'

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const date = pickDate((await searchParams).date)
  const rooms = await apiGet('/api/resources', (data) => resource.array().parse(data))

  return (
    <>
      <h1>จองห้องและอุปกรณ์</h1>
      {rooms.length === 0 ? <p className="muted">ยังไม่มีห้อง</p> : <Schedule rooms={rooms} date={date} path="/resources" />}
    </>
  )
}
