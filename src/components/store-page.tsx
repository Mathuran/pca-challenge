import { Link } from '@tanstack/react-router'
import { ArrowLeft } from 'lucide-react'

import { DepositTable } from '#/components/deposit-table'
import { ItemsTable } from '#/components/items-table'
import { Page } from '#/components/page'
import { buttonVariants } from '#/components/ui/button-variants'
import { SectionCard, Stat } from '#/components/ui/card'
import type { BalanceView } from '#/lib/shared/deposits'
import { formatCents } from '#/lib/shared/money'
import { atStake, plural } from '#/lib/shared/report'
import type { Report, StoreView } from '#/lib/shared/report'

function Balances({ balances }: { balances: BalanceView[] }) {
  return (
    <SectionCard title="Money between stores">
      <ul className="text-sm">
        {balances.map(({ id, holder, owed, cents, cause, inferred }) => (
          <li key={id} className="border-t border-divider py-3">
            <strong>
              {holder} owes {owed} {formatCents(cents)}
            </strong>
            <p className="text-muted">
              {cause}.{inferred ? ' This match is inferred, so confirm it first.' : ''}
            </p>
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}

function StoreTabs({ stores, current }: { stores: StoreView[]; current: string }) {
  return (
    <nav aria-label="Stores" className="flex flex-wrap gap-2">
      {stores.map(({ id, city }) => (
        <Link
          key={id}
          to="/stores/$store"
          params={{ store: id }}
          aria-current={id === current ? 'page' : undefined}
          className={buttonVariants({ variant: id === current ? 'primary' : 'secondary' })}
        >
          {id} {city}
        </Link>
      ))}
    </nav>
  )
}

export function StorePage({ report, storeId }: { report: Report; storeId: string }) {
  const store = report.stores.find(({ id }) => id === storeId)
  const back = (
    <Link to="/" className="mb-2 inline-flex items-center gap-1 text-sm font-semibold text-primary">
      <ArrowLeft className="size-4" />
      Overview
    </Link>
  )
  if (!store) {
    return (
      <Page title={`No results for store ${storeId}`} back={back}>
        <p className="text-muted">Load its files, or choose another store from the overview.</p>
      </Page>
    )
  }
  const own = report.findings.filter((finding) => finding.store === store.id)
  const open = own.filter(({ level }) => level === 'action')
  const balances = report.balances.filter(
    ({ holder, owed }) => holder === store.id || owed === store.id,
  )
  return (
    <Page
      title={`${store.id} · ${store.city}`}
      intro={`${formatCents(store.sales)} in card sales. ${store.correct} of ${store.checked} receipts paid correctly.`}
      back={back}
    >
      <StoreTabs stores={report.stores} current={store.id} />
      <div className="grid gap-5 md:grid-cols-3">
        <Stat
          label="Need action"
          tone={open.length > 0 ? 'action' : 'ink'}
          value={open.length}
          note={`${formatCents(atStake(open))} at stake`}
        />
        <Stat
          label="To confirm"
          tone="confirm"
          value={own.filter(({ level }) => level === 'check').length}
          note="Listed in the action list"
        />
        <Stat
          label="Between stores"
          value={plural(balances.length, 'transfer')}
          note={balances.length > 0 ? 'Listed below' : 'No store holds another store’s money'}
        />
      </div>
      <SectionCard
        title="Open items"
        aside={
          <Link to="/actions" className="font-semibold text-primary hover:underline">
            All items
          </Link>
        }
      >
        {open.length > 0 ? (
          <ItemsTable label="Open items" findings={open} newKeys={report.newKeys} />
        ) : (
          <p className="text-muted">Nothing needs action.</p>
        )}
      </SectionCard>
      <SectionCard
        title={store.account === null ? 'Deposits' : `Deposits to account ${store.account}`}
        aside="One line per deposit"
      >
        <DepositTable
          label="Deposits"
          deposits={report.deposits.filter((deposit) => deposit.store === store.id)}
        />
      </SectionCard>
      {balances.length > 0 ? <Balances balances={balances} /> : null}
    </Page>
  )
}
