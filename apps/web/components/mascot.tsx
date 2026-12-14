/** น้องสล็อต: ช่องเวลาหนึ่งช่องบนปฏิทินที่มีชีวิต หูคือห่วงปฏิทิน */
export function Mascot({ mood = 'hello', className }: { mood?: 'hello' | 'sleep'; className?: string }) {
  const asleep = mood === 'sleep'
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* ขา */}
      <path d="M47 100v9M73 100v9" stroke="var(--brand)" strokeWidth="9" />
      {/* แขน: ตอนทักทายยกมือขวาโบก */}
      <path d={asleep ? 'M22 70q-9 7-8 17' : 'M22 70q-10 4-11 14'} stroke="var(--brand)" strokeWidth="8" />
      <path d={asleep ? 'M98 70q9 7 8 17' : 'M98 62q13-5 13-23'} stroke="var(--brand)" strokeWidth="8" />
      {/* ตัว */}
      <rect x="20" y="22" width="80" height="80" rx="20" fill="var(--surface)" stroke="var(--brand)" strokeWidth="5" />
      <path d="M22.5 46V42c0-10 8-17.500 17.500-17.500h40c10 0 17.500 7.500 17.500 17.500v4z" fill="var(--brand)" />
      {/* ห่วงปฏิทิน */}
      <path d="M42 14v18M78 14v18" stroke="var(--ink)" strokeWidth="7" />
      {asleep ? (
        <>
          <path d="M41 68q6 5 12 0M67 68q6 5 12 0" stroke="var(--ink)" strokeWidth="4" />
          <circle cx="60" cy="83" r="4" fill="var(--ink)" />
          <path d="M104 14h11l-11 12h11" stroke="var(--soft)" strokeWidth="3" />
        </>
      ) : (
        <>
          <ellipse cx="47" cy="68" rx="5" ry="7" fill="var(--ink)" />
          <ellipse cx="73" cy="68" rx="5" ry="7" fill="var(--ink)" />
          <circle cx="49" cy="65" r="2" fill="var(--surface)" />
          <circle cx="75" cy="65" r="2" fill="var(--surface)" />
          <path d="M51 82q9 9 18 0" stroke="var(--ink)" strokeWidth="4" />
        </>
      )}
      <ellipse cx="35" cy="80" rx="6" ry="4" fill="var(--bad)" opacity=".3" />
      <ellipse cx="85" cy="80" rx="6" ry="4" fill="var(--bad)" opacity=".3" />
    </svg>
  )
}
