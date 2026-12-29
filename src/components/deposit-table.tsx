import { StatusChip } from '#/components/ui/status-chip'
import type { Tone } from '#/components/ui/status-chip'
import { Table } from '#/components/ui/table'
import { formatDay } from '#/lib/shared/dates'
import type { DepositStatus, DepositView } from '#/lib/shared/deposits'
import { formatCents } from '#/lib/shared/money'

const STATUS: Record<DepositStatus, { tone: Tone; label: string }> = {
  received: { tone: 'ok', label: 'Received' },
  late: { tone: 'waiting', label: 'Late' },
  different: { tone: 'action', label: 'Amount differs' },
  wrong_account: { tone: 'action', label: 'Wrong account' },
  missing: { tone: 'action', label: 'Missing' },
  not_due: { tone: 'waiting', label: 'Not due' },
  no_file: { tone: 'check', label: 'No bank file' },
}

const COLUMNS = [
  { name: 'Sales day' },
  { name: 'Processor net', numeric: true },
  { name: 'Reached bank' },
  { name: 'Status' },
]

function arrival({ status, due, lines }: DepositView): string {
  if (lines.length === 0) {
    return status === 'not_due' ? `Due ${formatDay(due)}` : 'Not found'
  }
  return lines
    .map(({ postedDate, account, heldBy }) =>
      heldBy === null
        ? formatDay(postedDate)
        : `${formatDay(postedDate)} in ${account} (${heldBy})`,
    )
    .join(', ')
}

function differenceText({ status, expected, received }: DepositView): string {
  const difference = received - expected
  if (difference === 0 || (status !== 'different' && status !== 'wrong_account')) {
    return ''
  }
  return `${formatCents(Math.abs(difference))} ${difference < 0 ? 'short' : 'over'}`
}

export function DepositTable({ label, deposits }: { label: string; deposits: DepositView[] }) {
  return (
    <Table label={label} columns={COLUMNS}>
      {deposits.map((deposit) => (
        <tr key={deposit.id}>
          <th scope="row">{deposit.days.map((day) => formatDay(day)).join(' and ')}</th>
          <td className="text-right">{formatCents(deposit.expected)}</td>
          <td>{arrival(deposit)}</td>
          <td>
            <StatusChip {...STATUS[deposit.status]} />
            <span className="ml-2 text-muted">{differenceText(deposit)}</span>
          </td>
        </tr>
      ))}
    </Table>
  )
}
