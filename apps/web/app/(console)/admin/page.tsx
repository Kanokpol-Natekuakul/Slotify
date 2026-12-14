import { adminResource } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { apiGet, currentUser } from '../../../lib/api'
import { Resources } from './resources'

export default async function AdminPage() {
  if ((await currentUser())?.role !== 'admin') notFound()
  const resources = await apiGet('/api/admin/resources', (d) => adminResource.array().parse(d))
  return <Resources resources={resources} />
}
