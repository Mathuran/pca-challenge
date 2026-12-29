import { Link } from '@tanstack/react-router'
import { CircleAlert, CircleCheck } from 'lucide-react'

import { Page } from '#/components/page'
import { buttonVariants } from '#/components/ui/button-variants'
import { SectionCard, Stat } from '#/components/ui/card'
import { Table } from '#/components/ui/table'
import { formatDay } from '#/lib/shared/dates'
import { formatCents } from '#/lib/shared/money'
import type { FindingView } from '#/lib/shared/overview'
import { atStake, plural } from '#/lib/shared/report'
import type { Report, StoreView } from '#/lib/shared/report'

const COLUMNS = [
  { name: 'Store' },
  { name: 'Card sales', numeric: true },
  { name: 'Paid correctly', numeric: true },
  { name: 'Need action', numeric: true },
  { name: 'To confirm', numeric: true },
  { name: 'At stake', numeric: true },
]

const actions = (findings: FindingView[]) => findings.filter(({ level }) => level === 'action')

function Figures({ report }: { report: Report }) {
  const open = actions(report.findings)
  const bank = open.filter((finding) => finding.bank)
  const card = open.filter((finding) => !finding.bank)
  const total = (field: 'sales' | 'checked' | 'correct') =>
    report.stores.reduce((sum, store) => sum + store[field], 0)
  const healthy = open.length === 0
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label="Health"
        tone={healthy ? 'ok' : 'action'}
        value={
          <>
            {healthy ? <CircleCheck className="size-6" /> : <CircleAlert className="size-6" />}
            <span className="text-2xl">{healthy ? 'On track' : 'Needs attention'}</span>
          </>
        }
        note={`${total('correct')} of ${total('checked')} receipts paid correctly`}
      />
      <Stat
        label="Net card sales"
        value={formatCents(total('sales'))}
        note="Sales less refunds, before fees"
      />
      <Stat
        label="Card sale problems"
        tone={card.length > 0 ? 'action' : 'ink'}
        value={formatCents(atStake(card))}
        note={`${plural(card.length, 'item')} to act on`}
      />
      <Stat
        label="Bank problems"
        tone={bank.length > 0 ? 'action' : 'ink'}
        value={formatCents(atStake(bank))}
        note={`${plural(bank.length, 'deposit item')} to act on`}
      />
    </div>
  )
}

function StoreRow({ store, findings }: { store: StoreView; findings: FindingView[] }) {
  const own = findings.filter((finding) => finding.store === store.id)
  const open = actions(own)
  return (
    <tr>
      <th scope="row">
        <Link
          to="/stores/$store"
          params={{ store: store.id }}
          className="text-primary hover:underline"
        >
          {store.id} · {store.city}
        </Link>
      </th>
      <td className="text-right">{formatCents(store.sales)}</td>
      <td className="text-right">
        {store.correct} of {store.checked}
      </td>
      <td className="text-right">{open.length}</td>
      <td className="text-right">{own.filter(({ level }) => level === 'check').length}</td>
      <td className="text-right">{formatCents(atStake(open))}</td>
    </tr>
  )
}

function coverage({ files, stores, summary }: Report): string {
  const through = summary?.through ?? null
  if (through === null) {
    return 'No processor file is loaded yet.'
  }
  const behind = stores.filter(
    ({ id }) =>
      !files.some(
        (file) => file.status === 'active' && file.store === id && file.dataThrough >= through,
      ),
  )
  return behind.length === 0
    ? `All ${stores.length} stores have cashiering files through ${formatDay(through)}.`
    : `No cashiering file through ${formatDay(through)} for ${behind.map(({ id }) => id).join(', ')}.`
}

export function OverviewPage({ report }: { report: Report }) {
  const { summary, from, stores, findings, lastLoad } = report
  if (!summary) {
    return (
      <Page
        title="Load a week to check its card sales"
        intro="Choose the cashiering, processor and bank files for one week. You can add the next week on top at any time."
      >
        <Link to="/files" className={buttonVariants({ variant: 'primary' })}>
          Load files
        </Link>
      </Page>
    )
  }
  const range =
    from === null || summary.through === null
      ? ''
      : ` · ${formatDay(from)} to ${formatDay(summary.through)}`
  const count = actions(findings).length
  return (
    <Page title="Overview" intro={`${plural(stores.length, 'store')}${range}`}>
      <Figures report={report} />
      <SectionCard title="By store" aside="Choose a store for its sales and deposits">
        <Table label="By store" columns={COLUMNS}>
          {stores.map((store) => (
            <StoreRow key={store.id} store={store} findings={findings} />
          ))}
        </Table>
      </SectionCard>
      {lastLoad ? (
        <SectionCard title="Since your last load">
          <p className="text-sm">
            {plural(lastLoad.opened, 'new problem')}, {lastLoad.changed} changed and{' '}
            {lastLoad.cleared} cleared.{' '}
            <Link to="/changes" className="font-semibold text-primary hover:underline">
              See what changed
            </Link>
          </p>
        </SectionCard>
      ) : null}
      <div className="flex flex-wrap items-center gap-5">
        <Link to="/actions" className={buttonVariants({ variant: 'primary' })}>
          Review {plural(count, 'action item')}
        </Link>
        <p className="text-sm text-muted">{coverage(report)}</p>
      </div>
    </Page>
  )
}
