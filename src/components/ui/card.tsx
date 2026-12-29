import type { ReactNode } from 'react'

export function Card({ children }: { children: ReactNode }) {
  return <section className="rounded-xl border border-divider bg-surface p-6">{children}</section>
}

interface SectionCardProps {
  title: string
  aside?: ReactNode
  children: ReactNode
}

export function SectionCard({ title, aside, children }: SectionCardProps) {
  return (
    <Card>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        {aside === undefined ? null : <div className="text-sm text-muted">{aside}</div>}
      </div>
      {children}
    </Card>
  )
}

const TONES = { ink: 'text-ink', action: 'text-action', confirm: 'text-confirm', ok: 'text-ok' }

interface StatProps {
  label: string
  value: ReactNode
  note: string
  tone?: keyof typeof TONES
}

export function Stat({ label, value, note, tone = 'ink' }: StatProps) {
  return (
    <Card>
      <h2 className="text-sm text-muted">{label}</h2>
      <p className={`my-1 flex items-center gap-2 text-3xl font-bold ${TONES[tone]}`}>{value}</p>
      <p className="text-sm text-muted">{note}</p>
    </Card>
  )
}
