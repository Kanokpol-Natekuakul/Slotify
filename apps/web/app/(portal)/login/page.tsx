import { Mascot } from '../../../components/mascot'
import { safeNext } from '../../../lib/next-path'
import { LoginForm } from './login-form'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next)

  return (
    <div className="mx-auto max-w-sm text-center">
      <Mascot className="mx-auto size-28" />
      <h1 className="mt-2">เข้าสู่ระบบ</h1>
      {next !== '/resources' && <p className="muted mb-3">เข้าสู่ระบบก่อน แล้วจะพากลับไปที่เดิม</p>}
      <div className="text-left">
        <LoginForm next={next} />
      </div>
    </div>
  )
}
