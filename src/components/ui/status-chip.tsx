import { CircleAlert, CircleCheck, Clock, TriangleAlert } from 'lucide-react'

const TONES = {
  action: { Icon: CircleAlert, style: 'bg-action-tint text-action' },
  check: { Icon: TriangleAlert, style: 'bg-confirm-tint text-confirm' },
  ok: { Icon: CircleCheck, style: 'bg-ok-tint text-ok' },
  waiting: { Icon: Clock, style: 'bg-waiting-tint text-waiting' },
}

export type Tone = keyof typeof TONES

export function StatusChip({ tone, label }: { tone: Tone; label: string }) {
  const { Icon, style } = TONES[tone]
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      <Icon className="size-3.5" />
      {label}
    </span>
  )
}
