'use client'

/** เจอบ่อยสุดตอน API ฟรีกำลังตื่น ลองใหม่จึงมักผ่าน */
export default function Error({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-md px-4 py-16 text-center">
      <h1>โหลดหน้านี้ไม่สำเร็จ</h1>
      <p className="muted mb-4">เซิร์ฟเวอร์อาจกำลังเริ่มทำงาน ซึ่งใช้เวลาราว 1 นาที แล้วค่อยลองใหม่</p>
      <button type="button" className="btn" onClick={() => retry()}>
        ลองใหม่
      </button>
    </main>
  )
}
