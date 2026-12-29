import { formatDay } from '#/lib/shared/dates'
import type { DepositStatus, DepositView } from '#/lib/shared/deposits'
import { formatCents } from '#/lib/shared/money'

const PROBLEMS = new Set<DepositStatus>(['different', 'wrong_account', 'missing', 'no_file'])

function differenceText({ expected, received }: DepositView): string {
  const difference = received - expected
  return difference === 0
    ? ''
    : `${formatCents(Math.abs(difference))} ${difference < 0 ? 'short' : 'over'}`
}

function statusText(deposit: DepositView): string {
  switch (deposit.status) {
    case 'received':
      return 'Right account, in full'
    case 'late':
      return 'Right account, in full, but late'
    case 'different':
      return `Right account, ${differenceText(deposit)}`
    case 'wrong_account': {
      const holders = new Set(deposit.lines.flatMap(({ heldBy }) => heldBy ?? []))
      const difference = differenceText(deposit)
      return `Wrong account: ${[...holders].join(', ')}'s${difference === '' ? '' : `, ${difference}`}`
    }
    case 'missing':
      return 'Missing'
    case 'not_due':
      return 'Not due yet'
    case 'no_file':
      return 'No bank file for this day'
    default: {
      const exhaustive: never = deposit.status
      return exhaustive
    }
  }
}

function DepositRow({ deposit }: { deposit: DepositView }) {
  const { days, due, expected, received, lines, status } = deposit
  return (
    <tr className="align-top odd:bg-bar">
      <th scope="row" className="px-3 py-2 font-medium">
        {days.map((day) => formatDay(day)).join(' and ')}
      </th>
      <td className={`px-3 py-2 ${PROBLEMS.has(status) ? 'font-semibold text-short' : ''}`}>
        {statusText(deposit)}
      </td>
      <td className="px-3 py-2 text-right">{formatCents(expected)}</td>
      <td className="px-3 py-2 whitespace-nowrap">{formatDay(due)}</td>
      <td className="px-3 py-2 text-right">{lines.length > 0 ? formatCents(received) : 'None'}</td>
      <td className="px-3 py-2">
        {lines.map(({ account, postedDate, cents }) => (
          <span key={`${account}-${postedDate}-${cents}`} className="block">
            {account}, {formatDay(postedDate)}
          </span>
        ))}
      </td>
    </tr>
  )
}

export function DepositTable({ store, deposits }: { store: string; deposits: DepositView[] }) {
  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-2xl text-left">
        <caption className="pb-2 text-left text-lg font-semibold">Store {store}</caption>
        <thead className="border-b-2 border-binder text-sm text-pencil">
          <tr>
            <th className="px-3 py-1 font-medium">Batch</th>
            <th className="px-3 py-1 font-medium">Result</th>
            <th className="px-3 py-1 text-right font-medium">Processor owes</th>
            <th className="px-3 py-1 font-medium">Due</th>
            <th className="px-3 py-1 text-right font-medium">Bank received</th>
            <th className="px-3 py-1 font-medium">Account and day</th>
          </tr>
        </thead>
        <tbody>
          {deposits.map((deposit) => (
            <DepositRow key={deposit.id} deposit={deposit} />
          ))}
        </tbody>
      </table>
    </div>
  )
}
