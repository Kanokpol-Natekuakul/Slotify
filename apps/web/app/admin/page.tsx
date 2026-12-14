import { adminResource, rateRule } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { apiGet, currentUser } from '../../lib/api'
import { RateRules } from './rate-rules'
import { ResourceForm } from './resource-form'

export default async function AdminPage() {
  // แค่ซ่อนหน้า การตรวจสิทธิ์จริงอยู่ที่ API
  if ((await currentUser())?.role !== 'admin') notFound()
  const resources = await apiGet('/api/admin/resources', (d) => adminResource.array().parse(d))
  const rules = await apiGet('/api/admin/rate-rules', (d) => rateRule.array().parse(d))

  return (
    <>
      <h1>จัดการห้อง</h1>
      <div className="cards">
        {resources.map((r) => (
          <ResourceForm key={r.id} resource={r} />
        ))}
        <ResourceForm />
      </div>
      <h1>กฎราคา</h1>
      <RateRules rules={rules} resources={resources} />
    </>
  )
}
