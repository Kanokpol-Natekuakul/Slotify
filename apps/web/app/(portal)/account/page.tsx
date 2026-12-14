import { redirect } from 'next/navigation'
import { currentUser } from '../../../lib/api'
import { PasswordForm } from './password-form'

export default async function AccountPage() {
  const user = await currentUser()
  if (!user) redirect('/login?next=/account')

  return (
    <div className="mx-auto max-w-sm">
      <h1>บัญชีของฉัน</h1>
      <p className="muted mb-4">
        {user.name}, {user.email}
      </p>
      <PasswordForm />
    </div>
  )
}
