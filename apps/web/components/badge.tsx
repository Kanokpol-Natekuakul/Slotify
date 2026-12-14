import { toneClass } from '../lib/status'

export function Badge({ label: [text, tone] }: { label: [string, keyof typeof toneClass] }) {
  return <span className={`badge ${toneClass[tone]}`}>{text}</span>
}
