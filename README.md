# Slotify

ระบบจองห้องและอุปกรณ์ คิดราคาตามช่วงเวลา และเก็บเงิน ทำเพื่อฝึกทักษะ full-stack

## รันทั้งระบบ

```bash
docker compose up -d --build
```

`--build` ทำให้ image ตรงกับโค้ดล่าสุด

- เว็บ: http://localhost:3000
- เอกสาร API (กดทดลองยิงได้): http://localhost:3000/api/docs
- บัญชีตัวอย่าง: `admin@slotify.test`, `staff@slotify.test`, `member@slotify.test` รหัสผ่าน `slotify-dev-password`

ค่า default เป็นของเครื่อง dev เท่านั้น และ payment เป็นตัวจำลองที่ผู้ใช้กดจ่ายเองได้ ห้ามนำไปเปิดใช้บน server จริง

## Deploy

ดู [docs/DEPLOY.md](docs/DEPLOY.md) สำหรับเอาขึ้นแพ็กเกจฟรีไว้โชว์

## พัฒนา

ต้องมี Node 24, Docker และ pnpm (`corepack enable --install-directory ~/.local/bin pnpm`)

```bash
cp .env.example .env
pnpm install
pnpm db:up
pnpm db:setup
pnpm dev
```

`pnpm dev` เปิดเว็บ, API และ worker

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

test ใช้ฐานข้อมูล `slotify_test` แยกจากข้อมูล dev

ถ้าแก้ schema ให้รัน `pnpm --filter @slotify/api db:generate` แล้ว `pnpm db:setup`

## ใช้ผ่าน CLI

CLI ใช้ JWT ไม่ใช้ cookie เก็บ token ที่ `~/.config/slotify/tokens.json`

```bash
pnpm cli login member@slotify.test
pnpm cli rooms
pnpm cli book <roomId> 2027-01-11T13:00 2027-01-11T14:00
pnpm cli bookings
pnpm cli logout
```

เวลาที่ใส่เป็นเวลาไทย ตั้ง `SLOTIFY_URL` ได้ถ้า API ไม่ได้อยู่ที่ `http://127.0.0.1:3000`

## สถาปัตยกรรม

```mermaid
flowchart LR
  B[Browser] --> W[Next.js :3000]
  W -->|/api rewrite และ SSR| A[Fastify :3001]
  A --> D[(PostgreSQL)]
  A -->|นับ login ผิด| R[(Redis)]
  K[Worker] --> D
  K -->|แจ้งเตือน| N[Discord หรือ log]
  K -->|คืนเงิน| P[Payment provider]
  P -->|webhook ที่เซ็นชื่อ| A
```

สถานะการจอง

```mermaid
stateDiagram-v2
  [*] --> PENDING
  PENDING --> CONFIRMED: จ่ายเงิน
  PENDING --> CANCELLED
  PENDING --> EXPIRED: เกิน 15 นาที
  CONFIRMED --> CHECKED_IN: staff
  CONFIRMED --> CANCELLED: อาจมีค่าปรับ
  CONFIRMED --> NO_SHOW: สาย 30 นาที
  CHECKED_IN --> COMPLETED
```

## เอกสารอื่น

- [docs/PLAN.md](docs/PLAN.md) แผนและกติกา
- [docs/DECISIONS.md](docs/DECISIONS.md) ทำไมโค้ดถึงเป็นแบบนี้
