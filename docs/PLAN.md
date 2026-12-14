# แผนโปรเจค v2: ระบบจองทรัพยากรและคิดค่าบริการ

ฉบับนี้เกลาจากแผนเดิม ส่วนที่ไม่ได้พูดถึงให้ใช้ตามแผนเดิม ค่าที่เขียนว่า "เสนอ" คือค่าตั้งต้นที่แก้ได้

## ยังไม่ได้ตัดสินใจ

- Payment: mock, Stripe test mode หรือ Omise test mode (เสนอ: mock ก่อน แล้วค่อยต่อของจริง)
- ชั่วโมงต่อสัปดาห์ (ใช้ปรับความยาวของแต่ละ phase)

## เป้าหมาย

ฝึกทักษะ เลขสัปดาห์คือลำดับงาน ไม่ใช่เส้นตาย ผ่านเกณฑ์ของ phase ก่อนแล้วค่อยไปต่อ

## Stack

TypeScript ทั้งหมด ตัว library ด้านล่างเป็นค่าที่เสนอ

| ส่วน | เลือก | เหตุผล |
|---|---|---|
| โครง repo | pnpm workspace: `apps/api`, `apps/web`, `packages/shared` | แชร์ type และ schema ระหว่างสองฝั่ง |
| Backend | Fastify | เล็ก ได้เขียน middleware, auth และ error handling เอง |
| Database | Drizzle กับ PostgreSQL | เขียนใกล้ SQL และมี `.for('update')` ส่วน exclusion constraint เขียนเป็น SQL migration |
| Validation | Zod | ใช้ schema ชุดเดียวทั้งสองฝั่ง และสร้าง OpenAPI ได้ |
| Frontend | Next.js (App Router) | ฝึก Next.js โดยให้ business logic ทั้งหมดอยู่ที่ Fastify |
| Test | Vitest กับ Postgres จริงใน Docker | constraint และ lock ทดสอบกับ mock ไม่ได้ |

### Next.js คู่กับ Fastify

- Next.js ส่งต่อ `/api/*` ไปที่ Fastify ด้วย rewrites เบราว์เซอร์จึงเห็น origin เดียว ไม่ต้องตั้ง CORS
- Next.js ไม่ต่อฐานข้อมูลเอง และไม่มี business logic
- Server Component ที่เรียก API ต้องส่ง cookie ของผู้ใช้ต่อไปให้ Fastify เอง และห้าม cache ข้อมูลเฉพาะผู้ใช้
- การตรวจสิทธิ์ทำที่ Fastify เสมอ การซ่อนหน้าใน Next.js เป็นแค่เรื่อง UI
- กัน CSRF ที่ Fastify
- Expiration worker รันเป็น process แยกจาก `apps/api`

## ขอบเขต

- Auth หลักคือ session cookie (`HttpOnly`, `Secure`, `SameSite`) พร้อมกัน CSRF เก็บ session ใน Postgres ไม่ใช้ Redis
- JWT อยู่ในแผน ทำหลังระบบหลักเสร็จ และมีผู้ใช้จริงคือ CLI เล็ก ๆ ที่เรียก API จองห้อง ใช้ access token อายุสั้น กับ refresh token ที่เก็บเป็น hash, หมุนทุกครั้งที่ใช้ และเพิกถอนได้
- Redis เป็นแบบฝึกเสริมหลังจบ เช่น rate limit หน้า login
- Webhook ตรวจด้วย signature (HMAC) ของ payment provider ไม่ใช้ JWT
- Notification ใช้ Discord webhook, Email หรือ LINE Messaging API (LINE Notify ปิดบริการแล้วตั้งแต่ปี 2025)

## Schema ที่ต้องแก้

### เวลาและเงิน
- เวลาเก็บเป็น `timestamptz` ส่วนกฎราคาตีความตาม `Asia/Bangkok`
- เงินเก็บเป็นจำนวนเต็มหน่วยสตางค์
- ช่วงจองเป็นช่องละ 30 นาที (เสนอ)

### bookings
- เพิ่ม `blocked_until` = `ends_at` + buffer ณ เวลาจอง
- เพิ่ม `due_at` สำหรับ `PENDING` (เสนอ: 15 นาที)

```sql
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(starts_at, blocked_until, '[)') WITH &&
) WHERE (status IN ('PENDING','CONFIRMED','CHECKED_IN','COMPLETED'))
```

- ใส่ `COMPLETED` ด้วย เพื่อให้ buffer หลังใช้งานยังกันเวลาอยู่ ถ้าเช็คเอาท์ก่อนเวลาแล้วจะปล่อยคิว ให้ปรับ `blocked_until`
- `PENDING` ที่เลย `due_at` ยังกันเวลาอยู่จนกว่า worker จะรัน ตอนสร้างการจองให้ expire รายการที่ทับและเลยกำหนดใน transaction เดียวกัน
- จับ error `23P01` แล้วตอบ 409 ส่วน `40P01` (deadlock) ให้ retry
- การเช็คเวลาว่างก่อน insert ใช้แสดงผลเท่านั้น ความถูกต้องมาจาก constraint

### rate_rules
- แยก `multiplier_or_rate` เป็น `kind` (`MULTIPLIER` | `FIXED_RATE`) และ `value`
- เพิ่ม `priority` สำหรับกฎที่ทับกัน
- การจองที่คร่อมช่วง peak และ off-peak คิดราคาแยกตามช่วง

### resources
- เพิ่มเวลาเปิดปิด

### invoices และการเงิน
- เก็บ snapshot รายการราคา ณ เวลาจอง การแก้กฎราคาภายหลังต้องไม่เปลี่ยนบิลเก่า
- สถานะ (เสนอ): `UNPAID`, `PAID`, `VOID`, `REFUND_PENDING`, `REFUNDED`, `PARTIALLY_REFUNDED`
- `payment_transactions` มี `type` (`CHARGE` | `REFUND`) และ unique `(provider, external_tx_id, type)`
- เพิ่ม `webhook_events` unique `(provider, event_id)` สำหรับกันประมวลผลซ้ำ
- `idempotency_key` ใช้กับ request ที่เราส่งออกไปหา provider

### outbox
- เพิ่ม `outbox_messages` เขียนใน transaction เดียวกับการเปลี่ยนสถานะ แล้ว worker ส่งภายหลัง
- ส่งพลาดให้ retry ข้อความอาจซ้ำได้ แต่ไม่หาย

## กติกาที่ต้องตัดสิน (ค่าที่เสนอ)

| กรณี | ค่าที่เสนอ |
|---|---|
| Webhook จ่ายสำเร็จมาหลัง `EXPIRED` หรือ `CANCELLED` | บันทึกธุรกรรม ตั้งบิลเป็น `REFUND_PENDING` แล้วคืนเงิน |
| ยกเลิกหลังจ่าย | คืนเงิน = ยอดจ่าย − ค่าปรับ |
| ค่าปรับ | ก่อนเริ่มเกิน 24 ชม. ฟรี, น้อยกว่านั้น 50% |
| Check-in | staff กดได้ตั้งแต่ก่อนเริ่ม 15 นาที |
| `NO_SHOW` | เลยเวลาเริ่ม 30 นาทีแล้วยังไม่ check-in |
| `COMPLETED` | staff กด หรือ worker ปิดเมื่อถึง `ends_at` |

## ความพร้อมกัน

- Webhook, cancel, check-in และ worker ล็อกแถว `bookings` ก่อน แล้วค่อยแตะ `invoices` ตามลำดับเดียวกัน
- เปลี่ยนสถานะแบบมีเงื่อนไข เช่น `UPDATE ... WHERE status = 'PENDING'`
- Worker ใช้ `FOR UPDATE SKIP LOCKED`

## Roadmap

ทุก phase จบด้วยการตรวจที่ผ่านหรือไม่ผ่านได้ และเขียนเทสใน phase นั้นเลย

| สัปดาห์ | งาน | ผ่านเมื่อ |
|---|---|---|
| 1 | Docker Compose, migration แรก, CI (lint, typecheck, test), login และหน้าแสดงรายการห้องแบบ end-to-end | `pnpm db:up` และ `pnpm dev` แล้ว login เห็นห้องได้ และ CI เขียว (รัน app ใน Docker ทั้งหมดในสัปดาห์ที่ 6) |
| 2 | จองได้ด้วยราคาพื้นฐาน, constraint, หน้าจอง | ยิงพร้อมกัน 10 request ได้ 201 หนึ่งรายการ และ 409 เก้ารายการ |
| 3 | Pricing engine, rate_rules, RBAC, หน้า admin | unit test ราคาครอบคลุมช่วงคร่อมและกฎทับกัน |
| 4 | Payment mock, webhook, expiration worker | ส่ง webhook เดิม 3 ครั้งพร้อมกัน บันทึกเงินครั้งเดียว และเทสจ่ายหลังหมดอายุผ่าน |
| 5 | Cancel, refund, check-in, NO_SHOW, outbox และแจ้งเตือนรวมถึงเตือนก่อนถึงเวลา | เทสทุก transition รวมที่ต้องถูกปฏิเสธ |
| 6 | OpenAPI, README, Dockerfile แบบ multi-stage, dashboard รายรับ, ต่อ gateway test mode | Definition of Done ครบ |
| 7 | JWT และ CLI client | CLI จองห้องได้ และ refresh token ที่ใช้ซ้ำถูกปฏิเสธ |
