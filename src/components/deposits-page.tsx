import { useState } from 'react'

import { BalanceList } from '#/components/balance-list'
import { DepositTable } from '#/components/deposit-table'
import { FindingList } from '#/components/finding-list'
import { OutdatedNotice } from '#/components/outdated-notice'
import { StoreFilter } from '#/components/store-filter'
import { formatDay } from '#/lib/shared/dates'
import type { DepositsOverview } from '#/lib/shared/deposits'
import type { Level } from '#/lib/shared/overview'

interface DepositsPageProps {
  overview: DepositsOverview
  onRecalculate: () => Promise<void>
}

function headline({ summary, findings }: DepositsOverview): string {
  if (!summary) {
    return 'Load a week to check its deposits'
  }
  if (summary.outdated) {
    return 'Deposits need recalculating'
  }
  const count = findings.filter(({ level }) => level === 'action').length
  return count === 1 ? '1 deposit problem needs action' : `${count} deposit problems need action`
}

function introduction({ summary, batchesCorrect, batchesDue }: DepositsOverview): string {
  if (!summary) {
    return 'Go to Card sales and load the cashiering, processor and bank files.'
  }
  const { bankThrough } = summary
  return bankThrough === null
    ? 'No bank file is loaded yet.'
    : `${batchesCorrect} of ${batchesDue} card batches due so far reached the right account in full. Bank files are loaded through ${formatDay(bankThrough)}.`
}

function Deposits({ overview }: { overview: DepositsOverview }) {
  const [store, setStore] = useState('')
  const matches = (code: string) => store === '' || code === store
  const deposits = overview.deposits.filter((deposit) => matches(deposit.store))
  const atLevel = (level: Level) =>
    overview.findings.filter((finding) => finding.level === level && matches(finding.store))
  const unconfirmed = atLevel('check')

  return (
    <>
      <StoreFilter
        stores={[...overview.deposits, ...overview.findings].map((row) => row.store)}
        value={store}
        onChange={setStore}
      />
      <FindingList
        title="Needs action"
        empty="Nothing needs action."
        findings={atLevel('action')}
      />
      {unconfirmed.length > 0 ? (
        <FindingList title="Confirm" empty="" findings={unconfirmed} />
      ) : null}
      <section className="mt-10">
        <h2 className="text-2xl font-semibold">Every card batch</h2>
        {[...Map.groupBy(deposits, (deposit) => deposit.store)].map(([code, rows]) => (
          <DepositTable key={code} store={code} deposits={rows} />
        ))}
      </section>
      <BalanceList
        balances={overview.balances.filter(({ holder, owed }) => matches(holder) || matches(owed))}
      />
      <FindingList title="Not due yet" empty="Nothing is waiting." findings={atLevel('waiting')} />
      <FindingList
        title="Resolved or explained"
        empty="Nothing resolved yet."
        findings={atLevel('closed')}
      />
    </>
  )
}

export function DepositsPage({ overview, onRecalculate }: DepositsPageProps) {
  const { summary } = overview
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <h1 className="text-4xl leading-tight font-semibold text-balance">{headline(overview)}</h1>
      {summary?.outdated === true ? (
        <OutdatedNotice onRecalculate={onRecalculate} />
      ) : (
        <p className="mt-3 max-w-prose text-lg text-pencil">{introduction(overview)}</p>
      )}
      {summary?.outdated === false ? <Deposits overview={overview} /> : null}
    </main>
  )
}
