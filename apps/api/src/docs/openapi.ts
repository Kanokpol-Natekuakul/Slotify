import swagger from '@fastify/swagger'
import swaggerUi from '@fastify/swagger-ui'
import {
  changePasswordRequest,
  roleInput,
  rescheduleRequest, createBookingRequest, loginRequest, rateRuleInput, refreshRequest, registerRequest, resourceInput } from '@slotify/shared'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'

interface RouteDoc {
  summary: string
  body?: z.ZodType
  query?: z.ZodType
}

const dateQuery = z.object({ date: z.iso.date() })

/** คำอธิบายของทุก route เทส `docs.test.ts` จะพังถ้ามี route ใหม่ที่ยังไม่ใส่ที่นี่ */
export const routeDocs: Record<string, RouteDoc> = {
  'GET /api/health': { summary: 'สถานะระบบ' },
  'POST /api/auth/register': { summary: 'สมัครสมาชิก', body: registerRequest },
  'POST /api/auth/login': { summary: 'เข้าสู่ระบบ ได้ session cookie', body: loginRequest },
  'POST /api/auth/logout': { summary: 'ออกจากระบบ' },
  'GET /api/auth/me': { summary: 'ผู้ใช้ปัจจุบัน' },
  'POST /api/token': { summary: 'ออก access และ refresh token สำหรับ API client', body: loginRequest },
  'POST /api/token/refresh': { summary: 'แลก token ชุดใหม่ refresh token เดิมใช้ไม่ได้อีก', body: refreshRequest },
  'POST /api/token/revoke': { summary: 'เพิกถอน refresh token ทั้งชุด', body: refreshRequest },
  'GET /api/resources': { summary: 'รายการห้อง' },
  'GET /api/resources/:id/photo': { summary: 'รูปของห้อง' },
  'PUT /api/admin/resources/:id/photo': { summary: 'อัปโหลดรูปห้อง (admin) ส่งไฟล์เป็น body' },
  'DELETE /api/admin/resources/:id/photo': { summary: 'ลบรูปห้อง (admin)' },
  'GET /api/resources/:id/busy': { summary: 'ช่วงที่ไม่ว่างของวัน', query: dateQuery },
  'GET /api/resources/:id/prices': { summary: 'ช่วงราคาของวัน', query: dateQuery },
  'POST /api/bookings/quote': { summary: 'คำนวณราคาก่อนจอง', body: createBookingRequest },
  'POST /api/bookings': { summary: 'จอง', body: createBookingRequest },
  'GET /api/bookings': { summary: 'การจองของฉัน' },
  'GET /api/bookings/:id': { summary: 'รายละเอียดการจอง' },
  'GET /api/admin/users': { summary: 'ผู้ใช้ทั้งหมด (admin)' },
  'PATCH /api/admin/users/:id': { summary: 'เปลี่ยนสิทธิ์ผู้ใช้ (admin)', body: roleInput },
  'GET /api/admin/invoices': { summary: 'บิลและการรับคืนเงินล่าสุด (admin)' },
  'POST /api/auth/password': { summary: 'เปลี่ยนรหัสผ่าน แล้วเครื่องอื่นหลุด', body: changePasswordRequest },
  'PATCH /api/bookings/:id': { summary: 'เลื่อนเวลาจองในห้องเดิม', body: rescheduleRequest },
  'GET /api/bookings/:id/history': { summary: 'ประวัติสถานะของการจอง' },
  'POST /api/bookings/:id/cancel': { summary: 'ยกเลิก คิดค่าปรับตามเวลาที่เหลือ' },
  'POST /api/bookings/:id/checkout': { summary: 'ขอลิงก์ชำระเงิน' },
  'POST /api/mock-gateway/:id/pay': { summary: 'จำลองการจ่ายเงินสำเร็จ (เฉพาะ mock)' },
  'POST /api/webhooks/payments': { summary: 'รับผลจาก gateway ต้องมี header x-payment-signature' },
  'GET /api/staff/bookings': { summary: 'การจองของวัน (staff)', query: dateQuery.partial() },
  'POST /api/staff/bookings/:id/check-in': { summary: 'Check-in (staff)' },
  'POST /api/staff/bookings/:id/complete': { summary: 'ปิดการใช้งาน (staff)' },
  'GET /api/staff/revenue': { summary: 'รายรับ 30 วัน (staff)' },
  'GET /api/admin/resources': { summary: 'ห้องทั้งหมด (admin)' },
  'POST /api/admin/resources': { summary: 'เพิ่มห้อง (admin)', body: resourceInput },
  'PUT /api/admin/resources/:id': { summary: 'แก้ห้อง (admin)', body: resourceInput },
  'GET /api/admin/rate-rules': { summary: 'กฎราคา (admin)' },
  'POST /api/admin/rate-rules': { summary: 'เพิ่มกฎราคา (admin)', body: rateRuleInput },
  'DELETE /api/admin/rate-rules/:id': { summary: 'ลบกฎราคา (admin)' },
}

const jsonSchema = (schema: z.ZodType) => z.toJSONSchema(schema, { io: 'input', target: 'draft-7', unrepresentable: 'any' })

export async function registerApiDocs(app: FastifyInstance) {
  // schema ใช้ทำเอกสารอย่างเดียว การตรวจข้อมูลจริงทำด้วย Zod ใน handler ที่เดียว
  app.setValidatorCompiler(() => () => true)

  await app.register(swagger, {
    openapi: {
      components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
      // ให้ Swagger UI มีปุ่ม Authorize ใส่ access token ได้ ถ้าไม่ใส่จะใช้ cookie
      security: [{ bearer: [] }, {}],
      info: { title: 'Slotify API', version: '1.0.0', description: 'เรียก POST /api/auth/login ก่อน เบราว์เซอร์จะเก็บ cookie ให้เอง' },
    },
  })
  await app.register(swaggerUi, { routePrefix: '/api/docs' })

  app.addHook('onRoute', (route) => {
    const doc = routeDocs[`${String(route.method)} ${route.url}`]
    if (!doc) return
    const params = route.url.includes(':id') ? jsonSchema(z.object({ id: z.uuid() })) : undefined
    route.schema = {
      summary: doc.summary,
      tags: [route.url.split('/')[2]!],
      ...(params && { params }),
      ...(doc.body && { body: jsonSchema(doc.body) }),
      ...(doc.query && { querystring: jsonSchema(doc.query) }),
    }
  })
}
