import { Card } from '#/components/ui/card'
import { formatDay } from '#/lib/shared/dates'
import type { DepositView } from '#/lib/shared/deposits'
import { formatCents } from '#/lib/shared/money'
import type { Evidence } from '#/lib/shared/overview'

type Field = [name: string, value: string | null]

function Fields({ fields }: { fields: Field[] }) {
  return (
    <dl className="text-sm">
      {fields.map(([name, value]) =>
        value === null ? null : (
          <div key={name} className="flex justify-between gap-4 py-1">
            <dt className="text-muted">{name}</dt>
            <dd className="text-right font-semibold">{value}</dd>
          </div>
        ),
      )}
    </dl>
  )
}

const money = (cents: number | null) => (cents === null ? null : formatCents(cents))
const when = (at: string) => `${formatDay(at)}${at.length > 10 ? `, ${at.slice(11, 16)}` : ''}`

function fieldsOf(record: Evidence): Field[] {
  const { source, id, place, at, last4, cents, merchant, fee, net, customer } = record
  const card: Field = ['Card', last4 === null ? null : `ending ${last4}`]
  switch (source) {
    case 'receipt':
      return [
        ['Receipt', `${id} at ${place}`],
        ['Rung up', when(at)],
        ['Customer', customer],
        card,
        ['Repair order', record.document],
        ['Amount', formatCents(cents)],
      ]
    case 'processor':
      return [
        ['Transaction', id],
        ['Merchant', merchant],
        ['Time (UTC)', when(at)],
        card,
        ['Gross', formatCents(cents)],
        ['Fee', money(fee)],
        ['Net', money(net)],
      ]
    case 'batch':
      return [
        ['Batch', id],
        ['Sales day', formatDay(at)],
        ['Net', formatCents(cents)],
      ]
    case 'bank':
      return [
        ['Description', id],
        ['Account', place],
        ['Posted', formatDay(at)],
        ['Amount', formatCents(cents)],
      ]
    default: {
      const exhaustive: never = source
      return exhaustive
    }
  }
}

function Record({ record }: { record: Evidence }) {
  const { fileName, line, lastLine, raw } = record
  return (
    <li className="border-t border-divider pt-2 first:border-t-0 first:pt-0">
      <Fields fields={fieldsOf(record)} />
      <p className="mt-2 text-xs text-muted">
        {fileName}, {line === lastLine ? `line ${line}` : `lines ${line} to ${lastLine}`}
      </p>
      <code className="block text-xs break-all text-muted">{raw}</code>
    </li>
  )
}

interface DepositProps {
  deposit: DepositView
  account: string | null
  cited: boolean
}

function Deposit({ deposit, account, cited }: DepositProps) {
  return (
    <li>
      <Fields
        fields={[
          ['Batch', deposit.batches.join(', ')],
          ['Due', formatDay(deposit.due)],
          ['Processor owes', formatCents(deposit.expected)],
          ['Should arrive in', account],
          ['Bank received', formatCents(deposit.received)],
          ...deposit.lines.map(({ account: paidTo, postedDate, cents, heldBy }): Field => [
            `${formatDay(postedDate)}, ${paidTo}${heldBy === null ? '' : ` (${heldBy})`}`,
            formatCents(cents),
          ]),
        ]}
      />
      {(cited ? [] : deposit.lines).map(({ fileName, line }) => (
        <p key={`${fileName}-${line}`} className="mt-2 text-xs text-muted">
          {fileName}, line {line}
        </p>
      ))}
    </li>
  )
}

interface EvidenceCardsProps {
  evidence: Evidence[]
  deposits: DepositView[]
  account: string | null
  bank: boolean
}

export function EvidenceCards({ evidence, deposits, account, bank }: EvidenceCardsProps) {
  const from = (...sources: Evidence['source'][]) =>
    evidence.filter(({ source }) => sources.includes(source))
  const columns = [
    { title: 'Receipt', records: from('receipt'), deposits: [], empty: 'No receipt.' },
    {
      title: 'Charge at processor',
      records: from('processor', 'batch'),
      deposits: [],
      empty: 'No charge found in the processor files.',
    },
    {
      title: 'Deposit at bank',
      records: from('bank'),
      deposits,
      empty: 'No deposit found in the bank files.',
    },
  ].filter((column) => !bank || column.records.length + column.deposits.length > 0)
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {columns.map((column, index) => (
        <Card key={column.title}>
          <h2 className="mb-2 font-semibold">
            {index + 1}. {column.title}
          </h2>
          {column.records.length + column.deposits.length > 0 ? (
            <ul className="space-y-3">
              {column.deposits.map((deposit) => (
                <Deposit
                  key={deposit.id}
                  deposit={deposit}
                  account={account}
                  cited={column.records.length > 0}
                />
              ))}
              {column.records.map((record) => (
                <Record key={`${record.fileName}-${record.line}-${record.at}`} record={record} />
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{column.empty}</p>
          )}
        </Card>
      ))}
    </div>
  )
}
