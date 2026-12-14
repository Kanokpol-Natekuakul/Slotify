import { bangkokDate, bangkokTime, type RevenueDay } from '@slotify/shared'
import { gte, sql } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { requireRole } from '../auth/guard'
import { paymentTransactions } from '../db/schema'
import type { AppDeps } from '../deps'

export function registerReportRoutes(app: FastifyInstance, deps: AppDeps) {
  /** รายรับจากเงินที่เข้าและออกจริง แยกตามวันเวลาไทย */
  app.get('/api/staff/revenue', async (request): Promise<RevenueDay[]> => {
    await requireRole(deps, request, ['staff', 'admin'])
    const today = bangkokTime(bangkokDate(deps.clock()), 0)
    const since = new Date(today.getTime() - 29 * 86_400_000)
    const day = sql<string>`to_char(${paymentTransactions.createdAt} at time zone 'Asia/Bangkok', 'YYYY-MM-DD')`
    const sum = (type: 'CHARGE' | 'REFUND') =>
      sql<number>`coalesce(sum(${paymentTransactions.amount}) filter (where ${paymentTransactions.type} = ${type}), 0)::int`
    const rows = await deps.db
      .select({ date: day, charged: sum('CHARGE'), refunded: sum('REFUND') })
      .from(paymentTransactions)
      .where(gte(paymentTransactions.createdAt, since))
      .groupBy(sql`1`)
      .orderBy(sql`1 desc`)
    return rows.map((r) => ({ ...r, net: r.charged - r.refunded }))
  })
}
