import { Redis } from 'ioredis'

export interface RateLimiter {
  /** นับหนึ่งครั้ง แล้วบอกว่ายังอยู่ในเพดานไหม */
  hit(key: string): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }>
  reset(key: string): Promise<void>
  close(): Promise<void>
}

export const LOGIN_LIMIT = { max: 10, windowSeconds: 15 * 60 }
/** เพดานรวมทั้งระบบ นับตาม IP ไม่ได้ด้วยเหตุผลเดียวกับ login */
export const REGISTER_LIMIT = { max: 20, windowSeconds: 60 * 60 }

// INCR กับ PEXPIRE ต้องเป็นขั้นเดียว ถ้าแยกกันแล้วโปรเซสตายตรงกลาง key จะไม่มีวันหมดอายุ
const HIT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return { count, redis.call('PTTL', KEYS[1]) }
`

export function createRedisLimiter(url: string, { max, windowSeconds } = LOGIN_LIMIT): RateLimiter {
  // ค่า default ของ ioredis จะต่อคิวคำสั่งรอจน Redis กลับมา ซึ่งทำให้ login ค้าง
  const redis = new Redis(url, { maxRetriesPerRequest: 1, connectTimeout: 1000, commandTimeout: 1000 })
  redis.on('error', (error) => console.error('redis error', error.message))

  return {
    async hit(key) {
      const [count, ttlMs] = (await redis.eval(HIT, 1, key, windowSeconds * 1000)) as [number, number]
      return count <= max ? { allowed: true } : { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil(ttlMs / 1000)) }
    },
    async reset(key) {
      await redis.del(key)
    },
    async close() {
      redis.disconnect()
    },
  }
}
