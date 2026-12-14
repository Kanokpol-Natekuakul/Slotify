import { SLOT_MINUTES, type PriceLine } from '@slotify/shared'

/** คิดราคาด้วยอัตราปกติ (กฎราคาตามช่วงเวลามาใน branch ถัดไป) */
export function priceBooking(baseHourlyRate: number, startsAt: Date, endsAt: Date) {
  const slots = (endsAt.getTime() - startsAt.getTime()) / (SLOT_MINUTES * 60_000)
  const amount = Math.round((baseHourlyRate * SLOT_MINUTES * slots) / 60)
  const lines: PriceLine[] = [
    { startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), hourlyRate: baseHourlyRate, amount, label: 'ราคาปกติ' },
  ]
  return { lines, total: amount }
}
