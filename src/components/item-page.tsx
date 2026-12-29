import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import { EvidenceCards } from '#/components/evidence-cards'
import { Page } from '#/components/page'
import { Card, SectionCard } from '#/components/ui/card'
import { StatusChip } from '#/components/ui/status-chip'
import type { Tone } from '#/components/ui/status-chip'
import { formatCents } from '#/lib/shared/money'
import type { FindingView, Level } from '#/lib/shared/overview'
import { recordName } from '#/lib/shared/report'
import type { Report } from '#/lib/shared/report'

const CHIPS: Record<Level, { tone: Tone; label: string }> = {
  action: { tone: 'action', label: 'Action needed' },
  check: { tone: 'check', label: 'To confirm' },
  waiting: { tone: 'waiting', label: 'Not due' },
  closed: { tone: 'ok', label: 'Resolved' },
}

function summaryOf({ store, cents, level }: FindingView): string | undefined {
  if (cents === 0 || level !== 'action') {
    return undefined
  }
  return `${store} is ${cents < 0 ? 'short' : 'over'} ${formatCents(Math.abs(cents))}.`
}

export function ItemPage({ report, itemKey }: { report: Report; itemKey: string }) {
  const finding = report.findings.find(({ key }) => key === itemKey)
  const back = (
    <Link
      to="/actions"
      className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-primary"
    >
      <ArrowLeft className="size-4" />
      Action list
    </Link>
  )
  if (!finding) {
    return (
      <Page title="This item is no longer listed" back={back}>
        <p className="text-muted">A later load may have cleared or changed it.</p>
      </Page>
    )
  }
  const batches = new Set(finding.evidence.flatMap(({ batch }) => batch ?? []))
  const deposits = report.deposits.filter((deposit) =>
    deposit.batches.some((batch) => batches.has(batch)),
  )
  const others = report.findings.filter(
    (other) =>
      other.bank &&
      other.key !== finding.key &&
      other.level === 'action' &&
      other.evidence.some(({ batch }) => batch !== null && batches.has(batch)),
  )
  const [deposit] = deposits
  return (
    <Page
      title={`${recordName(finding.label, finding.title)}: ${finding.title}`}
      intro={summaryOf(finding)}
      back={back}
    >
      <Card>
        <StatusChip {...CHIPS[finding.level]} />
        <p className="mt-3 font-semibold">Next step: {finding.nextStep}</p>
        <p className="mt-2 text-sm text-muted">{finding.detail}</p>
      </Card>
      <EvidenceCards
        bank={finding.bank}
        evidence={finding.evidence}
        deposits={deposits}
        account={report.stores.find(({ id }) => id === deposit?.store)?.account ?? null}
      />
      {others.length > 0 ? (
        <SectionCard title="A second problem on this deposit">
          <ul className="text-sm">
            {others.map((other) => (
              <li key={other.key}>
                {other.title}: {formatCents(Math.abs(other.cents))}.{' '}
                <Link
                  to="/item"
                  search={{ key: other.key }}
                  className="font-semibold text-primary hover:underline"
                >
                  See that item
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </Page>
  )
}
