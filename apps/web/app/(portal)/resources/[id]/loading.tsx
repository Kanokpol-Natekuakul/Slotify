export default function Loading() {
  return (
    <div className="grid gap-6 lg:grid-cols-[65fr_35fr]" aria-label="กำลังโหลดตารางเวลา">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 18 }, (_, i) => (
          <div key={i} className="h-14 animate-pulse rounded-lg bg-done-bg" />
        ))}
      </div>
      <div className="card h-64 animate-pulse bg-done-bg" />
    </div>
  )
}
