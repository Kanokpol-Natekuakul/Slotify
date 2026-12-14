export default function Loading() {
  return (
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-label="กำลังโหลด">
      {[0, 1, 2].map((i) => (
        <li key={i} className="card h-64 animate-pulse bg-done-bg" />
      ))}
    </ul>
  )
}
