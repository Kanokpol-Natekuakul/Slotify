import { adminUser } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { apiGet, currentUser } from '../../../../lib/api'
import { UserTable } from './user-table'

export default async function UsersPage() {
  const me = await currentUser()
  if (me?.role !== 'admin') notFound()
  const users = await apiGet('/api/admin/users', (d) => adminUser.array().parse(d))
  return <UserTable users={users} meId={me.id} />
}
