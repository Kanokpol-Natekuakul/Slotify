import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { routeDocs } from '../src/docs/openapi'
import { createTestApp, type TestApp } from './helpers'

let t: TestApp
beforeAll(async () => {
  t = await createTestApp()
  await t.app.ready()
})
afterAll(() => t.close())

describe('api docs', () => {
  it('describes every route in the OpenAPI spec', async () => {
    const spec = (await t.app.inject('/api/docs/json')).json() as { paths: Record<string, Record<string, { summary?: string }>> }
    const documented = Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, op]) => ({ key: `${method.toUpperCase()} ${path.replace(/\{(\w+)\}/g, ':$1')}`, op })),
    )
    expect(documented.filter((d) => !d.op.summary).map((d) => d.key)).toEqual([])
    expect(documented.map((d) => d.key).sort()).toEqual(Object.keys(routeDocs).sort())
  })

  it('serves Swagger UI', async () => {
    const res = await t.app.inject('/api/docs')
    expect([200, 302]).toContain(res.statusCode)
  })
})
