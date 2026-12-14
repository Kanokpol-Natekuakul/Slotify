import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { buildApp } from '../src/app'
import { loadConfig } from '../src/config'
import { createDb } from '../src/db/client'
import { AppError } from '../src/errors'

const database = createDb(loadConfig().DATABASE_URL)
const app = buildApp(database)

beforeAll(async () => {
  app.get('/test/conflict', async () => {
    throw new AppError(409, 'SLOT_TAKEN', 'Slot is already booked')
  })
  app.get('/test/crash', async () => {
    throw new Error('secret detail')
  })
  await app.ready()
})

afterAll(async () => {
  await app.close()
  await database.pool.end()
})

describe('api', () => {
  it('reports healthy when the database answers', async () => {
    const res = await app.inject('/api/health')
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ status: 'ok' })
  })

  it('returns the code and status of an AppError', async () => {
    const res = await app.inject('/test/conflict')
    expect(res.statusCode).toBe(409)
    expect(res.json().error.code).toBe('SLOT_TAKEN')
  })

  it('hides details of unexpected errors', async () => {
    const res = await app.inject('/test/crash')
    expect(res.statusCode).toBe(500)
    expect(res.body).not.toContain('secret detail')
  })

  it('can enable btree_gist for the booking constraint', async () => {
    await database.pool.query('create extension if not exists btree_gist')
  })
})
