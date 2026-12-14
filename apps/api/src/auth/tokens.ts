import type { SessionUser, TokenPair } from '@slotify/shared'
import { and, eq, gt, isNull } from 'drizzle-orm'
import { jwtVerify, SignJWT } from 'jose'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import type { Tx } from '../bookings/state'
import { refreshTokens, users } from '../db/schema'
import type { AppDeps } from '../deps'
import { AppError } from '../errors'

export const ACCESS_TTL_SECONDS = 15 * 60
const REFRESH_TTL_SECONDS = 30 * 24 * 60 * 60
const ISSUER = 'slotify'
const AUDIENCE = 'slotify-api'

const sha256 = (token: string) => createHash('sha256').update(token).digest('hex')
const key = (secret: string) => new TextEncoder().encode(secret)
const invalidRefresh = () => new AppError(401, 'BAD_REFRESH_TOKEN', 'Sign in again')

async function issue({ config, clock }: AppDeps, tx: Tx | AppDeps['db'], userId: string, familyId: string): Promise<TokenPair> {
  const now = clock()
  const seconds = Math.floor(now.getTime() / 1000)
  const refreshToken = randomBytes(32).toString('base64url')
  await tx
    .insert(refreshTokens)
    .values({ userId, familyId, tokenHash: sha256(refreshToken), expiresAt: new Date(now.getTime() + REFRESH_TTL_SECONDS * 1000) })
  const accessToken = await new SignJWT()
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(seconds)
    .setExpirationTime(seconds + ACCESS_TTL_SECONDS)
    .sign(key(config.JWT_SECRET))
  return { accessToken, refreshToken, expiresIn: ACCESS_TTL_SECONDS }
}

export const issueTokens = (deps: AppDeps, userId: string) => issue(deps, deps.db, userId, randomUUID())

/** access token เพิกถอนก่อนหมดอายุไม่ได้ จึงให้อายุสั้น ส่วนสิทธิ์อ่านจากฐานข้อมูลทุกครั้ง */
export async function findTokenUser({ db, config, clock }: AppDeps, token: string): Promise<SessionUser | undefined> {
  let userId: string | undefined
  try {
    const { payload } = await jwtVerify(token, key(config.JWT_SECRET), {
      algorithms: ['HS256'],
      issuer: ISSUER,
      audience: AUDIENCE,
      requiredClaims: ['exp', 'sub'],
      currentDate: clock(),
    })
    userId = payload.sub
  } catch {
    return undefined
  }
  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.id, userId!))
  return user
}

async function revokeFamily({ db, clock }: AppDeps, refreshToken: string) {
  const [found] = await db.select().from(refreshTokens).where(eq(refreshTokens.tokenHash, sha256(refreshToken)))
  if (!found) return
  await db.update(refreshTokens).set({ revokedAt: clock() }).where(eq(refreshTokens.familyId, found.familyId))
}

/** หมุน token: ใบเดิมใช้ได้ครั้งเดียว ถ้าถูกใช้ซ้ำแปลว่าอาจถูกขโมย จึงเพิกถอนทั้งชุด */
export async function rotateTokens(deps: AppDeps, refreshToken: string) {
  const now = deps.clock()
  const pair = await deps.db.transaction(async (tx) => {
    // UPDATE มีเงื่อนไข: สอง request พร้อมกันจะมีรายเดียวที่ได้แถวคืน
    const [claimed] = await tx
      .update(refreshTokens)
      .set({ usedAt: now })
      .where(
        and(
          eq(refreshTokens.tokenHash, sha256(refreshToken)),
          isNull(refreshTokens.usedAt),
          isNull(refreshTokens.revokedAt),
          gt(refreshTokens.expiresAt, now),
        ),
      )
      .returning()
    return claimed && issue(deps, tx, claimed.userId, claimed.familyId)
  })
  if (pair) return pair
  // อยู่นอก transaction เพื่อให้การเพิกถอนถูก commit แม้จะตอบ error
  await revokeFamily(deps, refreshToken)
  throw invalidRefresh()
}

export const revokeTokens = revokeFamily
