import { bangkokTime, canBook } from '@slotify/shared'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
})
beforeEach(() => t.reset())
afterAll(() => t.close())

describe('canBook', () => {
  const room = { openMinute: 600, closeMinute: 1320, bufferMinutes: 30 }
  const taken = [{ from: 720, to: 810 }]

  it('leaves room for the setup time before the next booking', () => {
    expect(canBook(630, 690, room, taken, 0)).toBe(true)
    expect(canBook(660, 720, room, taken, 0)).toBe(false)
    expect(canBook(810, 870, room, taken, 0)).toBe(true)
  })

  it('rejects past, closed and overlapping times', () => {
    expect(canBook(600, 660, room, [], 600)).toBe(false)
    expect(canBook(570, 630, room, [], 0)).toBe(false)
    expect(canBook(1290, 1350, room, [], 0)).toBe(false)
    expect(canBook(750, 780, room, taken, 0)).toBe(false)
  })
})

describe('GET /api/resources/:id/prices', () => {
  it('returns the price bands across opening hours', async () => {
    await t.createUser()
    const headers = await t.signIn('member@slotify.test')
    const room = await t.createResource()
    const res = await t.app.inject({ url: `/api/resources/${room.id}/prices?date=2030-01-07`, headers })
    expect(res.statusCode).toBe(200)
    const lines = res.json()
    expect(lines[0].startsAt).toBe(bangkokTime('2030-01-07', room.openMinute).toISOString())
    expect(lines.at(-1).endsAt).toBe(bangkokTime('2030-01-07', room.closeMinute).toISOString())
  })

  it('needs a signed-in user', async () => {
    const res = await t.app.inject({ url: '/api/resources/00000000-0000-4000-8000-000000000000/prices?date=2030-01-07' })
    expect(res.statusCode).toBe(401)
  })
})
