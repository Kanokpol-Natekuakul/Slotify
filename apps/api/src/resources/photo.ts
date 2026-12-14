import { sql } from 'drizzle-orm'
import { resourcePhotos } from '../db/schema'

export const photoVersion = sql<number | null>`floor(extract(epoch from ${resourcePhotos.updatedAt}) * 1000)::float8`

export const MAX_PHOTO_BYTES = 1024 * 1024

/** ดูจากไบต์ต้นไฟล์ ไม่เชื่อ header ที่ผู้ส่งตั้งเอง และไม่รับ SVG เพราะใส่ script ได้ */
export function imageType(bytes: Buffer) {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return undefined
}
