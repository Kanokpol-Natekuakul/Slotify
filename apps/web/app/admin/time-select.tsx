import { formatMinute, SLOT_MINUTES } from '@slotify/shared'

export function TimeSelect({ name, label, defaultValue }: { name: string; label: string; defaultValue: number }) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={defaultValue}>
        {Array.from({ length: 1440 / SLOT_MINUTES + 1 }, (_, i) => i * SLOT_MINUTES).map((m) => (
          <option key={m} value={m}>
            {formatMinute(m)}
          </option>
        ))}
      </select>
    </label>
  )
}
