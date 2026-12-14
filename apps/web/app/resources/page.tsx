import { formatBaht, formatMinute, resource } from '@slotify/shared'
import Link from 'next/link'
import { apiGet } from '../../lib/api'

export default async function ResourcesPage() {
  const resources = await apiGet('/api/resources', (data) => resource.array().parse(data))

  return (
    <>
      <h1>ห้องและอุปกรณ์</h1>
      {resources.length === 0 && <p className="muted">ยังไม่มีห้อง</p>}
      <ul className="cards">
        {resources.map((r) => (
          <li key={r.id} className="card">
            <h2>
              <Link href={`/resources/${r.id}`}>{r.name}</Link>
            </h2>
            <p>{r.description}</p>
            <p>{formatBaht(r.baseHourlyRate)} ต่อชั่วโมง</p>
            <p className="muted">
              เปิด {formatMinute(r.openMinute)} ถึง {formatMinute(r.closeMinute)}
            </p>
          </li>
        ))}
      </ul>
    </>
  )
}
