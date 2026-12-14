import { formatMinute, SLOT_MINUTES } from '@slotify/shared'

interface Props {
  name?: string
  label: string
  defaultValue?: number
  value?: number
  onChange?: (minute: number) => void
}

export function TimeSelect({ name, label, defaultValue, value, onChange }: Props) {
  return (
    <label>
      {label}
      <select name={name} defaultValue={defaultValue} value={value} onChange={onChange && ((e) => onChange(Number(e.target.value)))}>
        {Array.from({ length: 1440 / SLOT_MINUTES + 1 }, (_, i) => i * SLOT_MINUTES).map((m) => (
          <option key={m} value={m}>
            {formatMinute(m)}
          </option>
        ))}
      </select>
    </label>
  )
}
