import { formatMinute, resource } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { pickDate, Schedule } from '../../../components/schedule'
import { apiGet } from '../../../lib/api'

interface Props {
  params: Promise<{ id: string }>
  searchParams: Promise<{ date?: string }>
}

export default async function ResourcePage({ params, searchParams }: Props) {
  const { id } = await params
  const date = pickDate((await searchParams).date)
  const rooms = await apiGet('/api/resources', (data) => resource.array().parse(data))
  const room = rooms.find((r) => r.id === id)
  if (!room) notFound()

  return (
    <>
      <h1>{room.name}</h1>
      <p className="muted">
        {room.description} เปิด {formatMinute(room.openMinute)} ถึง {formatMinute(room.closeMinute)}
      </p>
      <Schedule rooms={[room]} date={date} path={`/resources/${id}`} />
    </>
  )
}
