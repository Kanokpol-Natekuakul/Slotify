import { adminResource, rateRule } from '@slotify/shared'
import { notFound } from 'next/navigation'
import { apiGet, currentUser } from '../../../../lib/api'
import { today } from '../../../../lib/time'
import { RateRules } from './rate-rules'

export default async function RatesPage() {
  if ((await currentUser())?.role !== 'admin') notFound()
  const [resources, rules] = await Promise.all([
    apiGet('/api/admin/resources', (d) => adminResource.array().parse(d)),
    apiGet('/api/admin/rate-rules', (d) => rateRule.array().parse(d)),
  ])
  return <RateRules rules={rules} resources={resources} today={today()} />
}
