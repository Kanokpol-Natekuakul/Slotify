import type { RateRule } from '@slotify/shared'
import { describe, expect, it } from 'vitest'
import { priceBooking } from '../src/pricing/price'

// 11 ม.ค. 2027 เป็นวันจันทร์
const at = (time: string) => new Date(`2027-01-11T${time}:00+07:00`)
const rule = (values: Partial<RateRule>): RateRule => ({
  id: values.name ?? 'r',
  resourceId: null,
  name: 'peak',
  daysOfWeek: [1],
  startMinute: 18 * 60,
  endMinute: 24 * 60,
  kind: 'MULTIPLIER',
  value: 150,
  priority: 0,
  ...values,
})

describe('pricing', () => {
  it('splits a booking that crosses into peak hours', () => {
    const price = priceBooking(20000, [rule({})], at('17:00'), at('19:00'))
    expect(price.lines.map((l) => [l.label, l.amount])).toEqual([
      ['ราคาปกติ', 20000],
      ['peak', 30000],
    ])
    expect(price.total).toBe(50000)
  })

  it('lets the higher priority rule win where rules overlap', () => {
    const rules = [rule({}), rule({ name: 'promo', kind: 'FIXED_RATE', value: 10000, priority: 5, startMinute: 19 * 60, endMinute: 20 * 60 })]
    const price = priceBooking(20000, rules, at('18:00'), at('21:00'))
    expect(price.lines.map((l) => [l.label, l.amount])).toEqual([
      ['peak', 30000],
      ['promo', 10000],
      ['peak', 30000],
    ])
  })

  it('prefers a room rule over a global rule of the same priority', () => {
    const rules = [rule({ name: 'all' }), rule({ name: 'room', resourceId: 'x', value: 200 })]
    expect(priceBooking(20000, rules, at('18:00'), at('19:00')).total).toBe(40000)
  })

  it('uses the Bangkok day of week, not UTC', () => {
    // จันทร์ 06:00 เวลาไทย ยังเป็นวันอาทิตย์ใน UTC
    const rules = [rule({ startMinute: 0 })]
    expect(priceBooking(20000, rules, at('06:00'), at('07:00')).total).toBe(30000)
  })

  it('ignores rules for other days', () => {
    expect(priceBooking(20000, [rule({ daysOfWeek: [0] })], at('18:00'), at('19:00')).total).toBe(20000)
  })
})
