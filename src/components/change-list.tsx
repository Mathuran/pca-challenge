import type { ChangeView } from '#/lib/shared/changes'
import { formatCents } from '#/lib/shared/money'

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
    <li className="px-4 py-4 odd:bg-bar">
      <div className="grid gap-x-6 sm:grid-cols-[1fr_auto]">
        <h3 className="font-semibold">{after?.label ?? label}</h3>
        <p className="text-sm text-pencil">Store {store}</p>
      </div>
      <p>{outcomeText(change)}</p>
      {after ? <p className="max-w-prose text-sm text-pencil">{after.detail}</p> : null}
      {isOpen ? <p className="mt-1 max-w-prose">{after.nextStep}</p> : null}
      <p className="mt-1 text-sm text-pencil">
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
    <section className="mt-10">
      <h2 className="text-2xl font-semibold">
        {title} <span className="font-normal text-pencil">{changes.length}</span>
      </h2>
      {changes.length > 0 ? (
        <ul className="mt-3 border-y-2 border-binder">
          {changes.map((change) => (
            <ChangeRow key={change.key} change={change} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-pencil">{empty}</p>
      )}
    </section>
  )
}
