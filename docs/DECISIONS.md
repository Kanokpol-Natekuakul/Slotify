# บันทึกการตัดสินใจ

อ่านคู่กับ PR ของแต่ละ branch เพื่อดูว่าทำไมโค้ดถึงเป็นแบบนี้

## 1. Login และรายการห้อง

- **Session เก็บเป็น hash** (`auth/session.ts`) token จริงอยู่ใน cookie ของผู้ใช้เท่านั้น
- **รหัสผ่านใช้ scrypt ของ Node** (`auth/password.ts`) ไม่ต้อง build native module
- **CSRF ตรวจ header `Origin`** (`auth/csrf.ts`) คู่กับ cookie `SameSite=Lax` เว็บจึงแก้ข้อมูลผ่าน `fetch` จากเบราว์เซอร์เท่านั้น ไม่ใช้ Server Actions
- **เทสใช้ฐานข้อมูล `slotify_test`** (`test/global-setup.ts`) เพราะล้างตารางทุกเทส ข้อมูล dev จะไม่หาย
- **เวลาส่งเข้ามาเป็น `clock`** (`clock.ts`) เทสหมดอายุได้โดยไม่ต้องรอ
- ยังไม่มี rate limit หน้า login เก็บไว้เป็นแบบฝึก Redis ตามแผน

## 2. การจองและกันจองซ้อน

- **ฐานข้อมูลตัดสินว่าชนกันหรือไม่** (`drizzle/0002_booking_no_overlap.sql`) โค้ดไม่เช็คก่อน insert เพราะสอง request เช็คผ่านพร้อมกันได้ แอปแค่แปลง error `23P01` เป็น 409
- **`40P01` ต้อง retry** (`bookings/create.ts`) insert พร้อมกันบน exclusion constraint อาจ deadlock
- **`blocked_until` เก็บตอนจอง** รวม buffer แล้ว เปลี่ยน buffer ของห้องภายหลังไม่กระทบรายการเดิม
- **สถานะเปลี่ยนได้ที่เดียว** (`bookings/state.ts`) ตาราง transition บอกว่าอะไรทำได้ และเขียน audit log ใน transaction เดียวกัน
- **รายการเลยกำหนดจ่ายถูกปิดตอนมีคนจองทับ** (`expireStaleOverlaps`) ไม่ต้องรอ worker

## 3. กฎราคาและสิทธิ์

- **คิดราคาทีละช่อง 30 นาที** (`pricing/price.ts`) การจองที่คร่อมช่วงราคาจึงถูกต้องเอง เวลาของกฎต้องลงช่องเช่นกัน
- **กฎทับกัน:** `priority` สูงชนะ, เท่ากันกฎเฉพาะห้องชนะ
- **ใบเสนอราคากับการจองใช้ฟังก์ชันเดียวกัน** ราคาที่เห็นก่อนกดตรงกับบิล
- **สิทธิ์ admin ตรวจด้วย hook ของทั้งกลุ่ม route** (`admin/routes.ts`) route ใหม่ในกลุ่มถูกตรวจอัตโนมัติ
- **ไม่มีการลบห้อง** ใช้ `isActive` เพราะการจองเก่าอ้างถึง

## 4. การชำระเงินและ worker

- **กันซ้ำสองชั้น** (`payments/webhook.ts`) `webhook_events` กัน event เดิม, unique ของ `payment_transactions` กัน charge เดิมที่มาด้วย event ใหม่
- **ตรวจ signature กับ body ดิบ** (`payments/signature.ts`) และปฏิเสธ timestamp เก่าเกิน 5 นาที
- **ล็อก booking ก่อน invoice เสมอ** ลำดับเดียวกันทุกที่จึงไม่ deadlock กันเอง
- **เงินเข้าแต่ยืนยันไม่ได้ก็ยังบันทึก แล้วคืน** ผ่าน outbox (`jobs/outbox.ts`) ถ้า gateway ล่มจะลองใหม่โดยเว้นช่วงนานขึ้น
- **Worker ใช้ `SKIP LOCKED`** รันหลายตัวได้ และไม่รอแถวที่ webhook ถืออยู่
- **Gateway เป็น mock** ผู้ใช้กดจ่ายเองได้ ห้ามใช้กับเงินจริง ของจริงเขียนตาม interface ใน `payments/provider.ts`
