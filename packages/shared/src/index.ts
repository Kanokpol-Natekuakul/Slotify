import { z } from 'zod'

export const healthResponse = z.object({ status: z.literal('ok') })
export type HealthResponse = z.infer<typeof healthResponse>

export const errorResponse = z.object({
  error: z.object({ code: z.string(), message: z.string() }),
})
export type ErrorResponse = z.infer<typeof errorResponse>

export const role = z.enum(['member', 'staff', 'admin'])
export type Role = z.infer<typeof role>

const email = z.string().trim().toLowerCase().pipe(z.email())

export const registerRequest = z.object({
  email,
  name: z.string().trim().min(1).max(100),
  password: z.string().min(10).max(200),
})
export const loginRequest = z.object({ email, password: z.string().min(1).max(200) })

export const changePasswordRequest = z.object({ currentPassword: z.string().min(1).max(200), newPassword: registerRequest.shape.password })

export const refreshRequest = z.object({ refreshToken: z.string().min(1).max(200) })

export const tokenPair = z.object({ accessToken: z.string(), refreshToken: z.string(), expiresIn: z.number() })
export type TokenPair = z.infer<typeof tokenPair>

export const sessionUser = z.object({ id: z.uuid(), email: z.string(), name: z.string(), role })
export type SessionUser = z.infer<typeof sessionUser>

export const resourceTypes = ['ROOM', 'MEETING', 'EQUIPMENT'] as const
export const resourceType = z.enum(resourceTypes)
export type ResourceType = z.infer<typeof resourceType>

export const resource = z.object({
  id: z.uuid(),
  type: resourceType,
  /** null คือยังไม่มีรูป ใช้ต่อท้าย URL ให้รูปใหม่ไม่ติด cache */
  photoVersion: z.number().nullable(),
  name: z.string(),
  description: z.string(),
  baseHourlyRate: z.number().int(),
  bufferMinutes: z.number().int(),
  openMinute: z.number().int(),
  closeMinute: z.number().int(),
})
export type Resource = z.infer<typeof resource>

export * from './booking'
export * from './console'
export * from './pricing'
export * from './policy'
export * from './format'
export * from './rates'
export * from './time'
export * from './schedule'
