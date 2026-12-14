import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { AppError } from '../src/errors'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp

beforeAll(async () => {
  t = await createTestApp()
  t.app.get('/test/conflict', async () => {
    throw new AppError(409, 'SLOT_TAKEN', 'Slot is already booked')
  })
  t.app.get('/test/crash', async () => {
    throw new Error('secret detail')
  })
})
afterAll(() => t.close())

describe('api basics', () => {
  it('reports healthy when the database answers', async () => {
    const res = await t.app.inject('/api/health')
    expect(res.json()).toEqual({ status: 'ok' })
  })

  it('returns the code and status of an AppError', async () => {
    const res = await t.app.inject('/test/conflict')
    expect(res.statusCode).toBe(409)
    expect(res.json().error.code).toBe('SLOT_TAKEN')
  })

  it('hides details of unexpected errors', async () => {
    const res = await t.app.inject('/test/crash')
    expect(res.statusCode).toBe(500)
    expect(res.body).not.toContain('secret detail')
  })
})
