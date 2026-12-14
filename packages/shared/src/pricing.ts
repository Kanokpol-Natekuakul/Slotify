import { SLOT_MINUTES, type PriceLine } from './booking'
import type { RateRule } from './rates'
import { bangkokDayOfWeek, bangkokMinuteOfDay } from './time'

const NORMAL_LABEL = 'ราคาปกติ'

/** กฎที่ชนะ: priority สูงกว่า ถ้าเท่ากันกฎเฉพาะห้องชนะกฎทุกห้อง แล้วตัดสินด้วย id ให้ผลคงที่ */
function ruleFor(rules: RateRule[], at: Date) {
  const day = bangkokDayOfWeek(at)
  const minute = bangkokMinuteOfDay(at)
  return rules
    .filter((r) => r.daysOfWeek.includes(day) && r.startMinute <= minute && minute < r.endMinute)
    .sort((a, b) => b.priority - a.priority || Number(b.resourceId !== null) - Number(a.resourceId !== null) || a.id.localeCompare(b.id))[0]
}

/**
 * คิดราคาทีละช่อง 30 นาที แล้วรวมช่องติดกันที่ใช้อัตราเดียวกันเป็นบรรทัดเดียว
 * rules ต้องกรองมาแล้วให้เหลือเฉพาะของห้องนี้และของทุกห้อง
 */
export function priceBooking(baseHourlyRate: number, rules: RateRule[], startsAt: Date, endsAt: Date) {
  const slotMs = SLOT_MINUTES * 60_000
  const segments: { from: number; to: number; hourlyRate: number; label: string }[] = []

  for (let from = startsAt.getTime(); from < endsAt.getTime(); from += slotMs) {
    const rule = ruleFor(rules, new Date(from))
    const hourlyRate = !rule ? baseHourlyRate : rule.kind === 'FIXED_RATE' ? rule.value : Math.round((baseHourlyRate * rule.value) / 100)
    const label = rule?.name ?? NORMAL_LABEL
    const last = segments.at(-1)
    if (last && last.hourlyRate === hourlyRate && last.label === label) last.to = from + slotMs
    else segments.push({ from, to: from + slotMs, hourlyRate, label })
  }

  const lines: PriceLine[] = segments.map(({ from, to, hourlyRate, label }) => ({
    startsAt: new Date(from).toISOString(),
    endsAt: new Date(to).toISOString(),
    hourlyRate,
    label,
    amount: Math.round((hourlyRate * (to - from)) / 3_600_000),
  }))
  return { lines, total: lines.reduce((sum, line) => sum + line.amount, 0) }
}
