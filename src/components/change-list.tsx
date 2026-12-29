import { SectionCard } from '#/components/ui/card'
import type { ChangeView } from '#/lib/shared/changes'
import { formatCents } from '#/lib/shared/money'
import { recordName } from '#/lib/shared/report'

interface Outcome {
  title: string
  cents: number
}

function describeOutcome({ title, cents }: Outcome): string {
  return cents === 0 ? title : `${title}, ${formatCents(Math.abs(cents))}`
}

function outcomeText({ before, after, change }: ChangeView): string {
  if (!before) {
    return after ? describeOutcome(after) : ''
  }
  if (!after) {
    return `${describeOutcome(before)}. ${change === 'arrived' ? 'It has now arrived.' : 'This is no longer a problem.'}`
  }
  return `Was: ${describeOutcome(before)}. Now: ${describeOutcome(after)}.`
}

function ChangeRow({ change }: { change: ChangeView }) {
  const { store, label, after, files } = change
  const isOpen = after?.level === 'action' || after?.level === 'check'
  return (
    <li className="border-t border-divider py-3 text-sm">
      <div className="grid gap-x-6 sm:grid-cols-[1fr_auto]">
        <h3 className="font-semibold">{recordName(after?.label ?? label, after?.title)}</h3>
        <p className="text-sm text-muted">Store {store}</p>
      </div>
      <p>{outcomeText(change)}</p>
      {after ? <p className="max-w-prose text-sm text-muted">{after.detail}</p> : null}
      {isOpen ? <p className="mt-1 max-w-prose">{after.nextStep}</p> : null}
      <p className="mt-1 text-sm text-muted">
        {files.length > 0
          ? `Because of ${files.join(' and ')}`
          : 'Because of several files together'}
      </p>
    </li>
  )
}

interface ChangeListProps {
  title: string
  empty: string
  changes: ChangeView[]
}

export function ChangeList({ title, empty, changes }: ChangeListProps) {
  return (
    <SectionCard title={title} aside={changes.length}>
      {changes.length > 0 ? (
        <ul>
          {changes.map((change) => (
            <ChangeRow key={change.key} change={change} />
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">{empty}</p>
      )}
    </SectionCard>
  )
}
