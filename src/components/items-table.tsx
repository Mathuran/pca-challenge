import { Link } from '@tanstack/react-router'

import { Table } from '#/components/ui/table'
import { formatCents } from '#/lib/shared/money'
import type { FindingView } from '#/lib/shared/overview'
import { recordName } from '#/lib/shared/report'

const COLUMNS = [
  { name: 'Store' },
  { name: 'Record' },
  { name: 'Problem and next step' },
  { name: 'Amount', numeric: true },
]

function amountText({ cents, level }: FindingView): string {
  if (cents === 0) {
    return ''
  }
  const amount = formatCents(Math.abs(cents))
  if (level === 'waiting' || level === 'closed') {
    return amount
  }
  return `${amount} ${cents < 0 ? 'short' : 'over'}`
}

interface ItemsTableProps {
  label: string
  findings: FindingView[]
  newKeys: string[]
}

export function ItemsTable({ label, findings, newKeys }: ItemsTableProps) {
  return (
    <Table label={label} columns={COLUMNS}>
      {findings.map((finding) => (
        <tr key={finding.key}>
          <th scope="row">{finding.store}</th>
          <td className="whitespace-nowrap">
            <Link
              to="/item"
              search={{ key: finding.key }}
              className="font-semibold text-primary hover:underline"
            >
              {recordName(finding.label, finding.title)}
            </Link>
          </td>
          <td>
            <strong>{finding.title}</strong>
            {newKeys.includes(finding.key) ? (
              <span className="ml-2 text-xs font-semibold text-muted">New in last load</span>
            ) : null}
            <p className="text-muted">{finding.nextStep}</p>
          </td>
          <td className="text-right whitespace-nowrap">{amountText(finding)}</td>
        </tr>
      ))}
    </Table>
  )
}
