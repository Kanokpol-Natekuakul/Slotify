import { setTimeout as sleep } from 'node:timers/promises'
import type { JobDeps } from '../deps'
import { tick } from './tick'

/** รอบใหม่เริ่มหลังรอบก่อนจบ จะได้ไม่ซ้อนกัน จบเมื่อ signal ถูกยกเลิก */
export async function runJobs(deps: JobDeps, intervalMs: number, signal: AbortSignal) {
  while (!signal.aborted) {
    await tick(deps).catch((error: unknown) => console.error('tick failed', error))
    await sleep(intervalMs, undefined, { signal }).catch(() => {})
  }
}
