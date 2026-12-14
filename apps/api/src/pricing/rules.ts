import { eq, isNull, or } from 'drizzle-orm'
import type { Db } from '../db/client'
import { rateRules } from '../db/schema'
import type { Tx } from '../bookings/state'

export const rulesForResource = (db: Db | Tx, resourceId: string) =>
  db.select().from(rateRules).where(or(eq(rateRules.resourceId, resourceId), isNull(rateRules.resourceId)))
