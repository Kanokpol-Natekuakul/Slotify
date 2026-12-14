# Deploy แบบฟรีสำหรับโชว์

| ส่วน | บริการ | ข้อจำกัดของแพ็กเกจฟรี (ตรวจเมื่อ ธ.ค. 2026) |
|---|---|---|
| เว็บ | Vercel Hobby | ใช้เชิงพาณิชย์ไม่ได้ |
| API และงานเบื้องหลัง | Render free web service | หลับเมื่อไม่มีคนเข้า 15 นาที ตื่นราว 1 นาที |
| ฐานข้อมูล | Neon free | 100 CU-hours ต่อเดือน หลับเองเมื่อว่าง |
| Redis | Upstash free | 500,000 คำสั่งต่อเดือน |

payment เป็นตัวจำลอง ห้ามใช้รับเงินจริง

## ขั้นตอน

ทำหลังจากไฟล์ `render.yaml` อยู่บน `main` แล้ว

### 1. Neon

สร้าง project เลือก region Singapore และ Postgres เวอร์ชันใหม่สุด แล้ว copy connection string แบบ **direct** (ปิด connection pooling)

### 2. Upstash

สร้างฐาน Redis แล้ว copy URL ที่ขึ้นต้นด้วย `rediss://`

### 3. Render

New > Blueprint > เลือก repo นี้ แล้วใส่ค่าที่ถาม

| ตัวแปร | ค่า |
|---|---|
| `DATABASE_URL` | จาก Neon |
| `REDIS_URL` | จาก Upstash |
| `WEB_ORIGIN` | ใส่ `https://example.vercel.app` ไปก่อน แก้ในข้อ 5 |
| `DISCORD_WEBHOOK_URL` | เว้นว่างได้ แจ้งเตือนจะออกใน log |

`JWT_SECRET` และ `PAYMENT_WEBHOOK_SECRET` Render สุ่มให้ ตารางในฐานข้อมูลสร้างเองตอน API เริ่ม
เมื่อขึ้นแล้ว เปิด `https://<ชื่อบริการ>.onrender.com/api/health` ต้องได้ `{"status":"ok"}`
ถ้าไม่ได้ ให้ดู log ของ Render ว่ามี error เรื่อง SSL หรือต่อฐานข้อมูลไม่ได้ไหม

ใช้ connection string ของ Neon ตามที่ copy มาได้เลย `pg` มอง `sslmode=require` เป็นการตรวจใบรับรองเต็มรูปแบบ (อาจเตือนใน log) และข้าม `channel_binding`

### 4. Vercel

Import repo นี้ ตั้ง **Root Directory** เป็น `apps/web` และใส่ environment variables **ก่อน** กด deploy ครั้งแรก

| ตัวแปร | ค่า |
|---|---|
| `API_URL` | `https://<ชื่อบริการ>.onrender.com` ไม่มี `/` ต่อท้าย |
| `DEMO_BANNER` | `true` |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` ให้ใช้ pnpm เวอร์ชันเดียวกับ repo |

`API_URL` ถูกฝังตอน build ถ้าเปลี่ยนต้อง redeploy

### 5. เชื่อมกลับ

แก้ `WEB_ORIGIN` ใน Render เป็น URL ของ Vercel (production domain ไม่มี `/` ต่อท้าย)

### 6. ใส่ข้อมูลตัวอย่าง (ครั้งเดียว จากเครื่องตัวเอง)

ตั้งรหัสใหม่ที่ไม่ใช้ที่อื่น อย่างน้อย 10 ตัว และอย่าเขียนลงใน repo

```bash
DATABASE_URL='<จาก Neon>' SEED_PASSWORD='<รหัสที่ตั้งเอง>' pnpm --filter @slotify/api db:seed
```

## ข้อควรระวัง

- **อย่าแจกบัญชีตัวอย่าง** ทั้ง `admin`, `staff`, `member` ใช้รหัสเดียวกัน และใครเข้าได้ก็เปลี่ยนรหัสได้ ให้คนดูสมัครเอง
- **อีเมลของ admin เป็นที่รู้กัน** คนอื่นใส่รหัสผิด 10 ครั้งจะทำให้ล็อกอินบัญชีนั้นไม่ได้ 15 นาที
- **อย่าตั้งตัว ping ไม่ให้ Render หลับ** ฐานข้อมูลจะตื่นตลอดและใช้โควตา Neon หมดก่อนสิ้นเดือน
- **ตอนหลับ งานเบื้องหลังหยุด** พอมีคนเข้าจะทำต่อ การจองที่หมดเวลาจ่ายไม่กันคนอื่นจอง
- **Preview deployment ของ Vercel** เปิดดูได้ แต่ login หรือจองไม่ได้ เพราะไม่ตรงกับ `WEB_ORIGIN`
