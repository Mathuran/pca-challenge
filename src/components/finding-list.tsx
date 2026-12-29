import { formatDay } from '#/lib/shared/dates'
import { formatCents } from '#/lib/shared/money'
import type { Evidence, FindingView } from '#/lib/shared/overview'

function Amount({ level, cents }: Pick<FindingView, 'level' | 'cents'>) {
  if (cents === 0) {
    return null
  }
  const amount = formatCents(Math.abs(cents))
  if (level !== 'action') {
    return <span className="text-lg">{amount}</span>
  }
  return (
    <span className={cents < 0 ? 'text-short' : 'text-over'}>
      <span className="text-lg font-semibold">{amount}</span> {cents < 0 ? 'short' : 'over'}
    </span>
  )
}

const SOURCE_TEXT: Record<Evidence['source'], string> = {
  receipt: 'Receipt',
  processor: 'Processor',
  batch: 'Batch',
  bank: 'Bank',
}

function EvidenceTable({ evidence }: { evidence: Evidence[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-pencil">
          <tr>
            <th className="py-1 pr-4 font-medium">Record</th>
            <th className="py-1 pr-4 font-medium">Store or account</th>
            <th className="py-1 pr-4 font-medium">Card</th>
            <th className="py-1 pr-4 text-right font-medium">Amount</th>
            <th className="py-1 font-medium">Where it is</th>
          </tr>
        </thead>
        <tbody>
          {evidence.map(
            ({ source, id, place, last4, cents, fileName, line, lastLine, raw, at }) => (
              <tr
                key={`${source}-${fileName}-${at}-${line}`}
                className="border-t border-rule align-top"
              >
                <td className="py-2 pr-4">
                  {SOURCE_TEXT[source]} {id}
                </td>
                <td className="py-2 pr-4">{place}</td>
                <td className="py-2 pr-4">{last4}</td>
                <td className="py-2 pr-4 text-right">{formatCents(cents)}</td>
                <td className="py-2">
                  {fileName}, {line === lastLine ? `line ${line}` : `lines ${line} to ${lastLine}`}
                  <code className="block text-xs break-all text-pencil">{raw}</code>
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}

function FindingRow({ finding }: { finding: FindingView }) {
  const { title, store, day, label, detail, nextStep, evidence, level, cents } = finding
  return (
    <li className="px-4 py-4 odd:bg-bar">
      <div className="grid gap-x-6 gap-y-1 sm:grid-cols-[1fr_auto]">
        <h3 className="font-semibold">
          {title}: {label}
        </h3>
        <p className="sm:row-span-2 sm:text-right">
          <Amount level={level} cents={cents} />
          <span className="block text-sm text-pencil">
            Store {store}, {formatDay(day)}
          </span>
        </p>
        <p className="max-w-prose">{nextStep}</p>
      </div>
      <details className="mt-2">
        <summary className="w-fit cursor-pointer text-sm text-binder underline underline-offset-4">
          Show the evidence
        </summary>
        <p className="my-2 max-w-prose text-sm">{detail}</p>
        {evidence.length > 0 ? <EvidenceTable evidence={evidence} /> : null}
      </details>
    </li>
  )
}

interface FindingListProps {
  title: string
  empty: string
  findings: FindingView[]
}

export function FindingList({ title, empty, findings }: FindingListProps) {
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-semibold">
        {title} <span className="font-normal text-pencil">{findings.length}</span>
      </h2>
      {findings.length > 0 ? (
        <ul className="mt-3 border-y-2 border-binder">
          {findings.map((finding) => (
            <FindingRow key={finding.key} finding={finding} />
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-pencil">{empty}</p>
      )}
    </section>
  )
}
