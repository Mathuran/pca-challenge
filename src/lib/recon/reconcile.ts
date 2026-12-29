import { formatCents } from '#/lib/shared/money'

import { createFinding } from './finding-kinds'
import type { Finding } from './finding-kinds'
import { cardReceipts, expectedFee, receiptKey, surchargedAmount } from './ledger'
import type { Ledger, LedgerCard } from './ledger'
import { linkedFindings } from './linked-findings'
import { Matcher } from './match'
import type { Link, Matches } from './match'
import { reconcileBank } from './reconcile-bank'
import type { BankReconciliation } from './reconcile-bank'
import { inForce } from './setup'
import type { Setup } from './setup'
import { dayOf } from './time'
import {
  openFindings,
  orphanFinding,
  pairReversals,
  reversalFinding,
  tieFinding,
} from './unlinked-findings'

export const ENGINE_VERSION = '2'

type ReceiptState = 'settled' | 'waiting' | 'undecided' | 'not_found' | 'reversed'

interface ReceiptResult {
  store: string
  no: string
  fileId: number
  line: number
  state: ReceiptState
  booked: number
  charged: number
  refunded: number
  surcharge: number
}

interface CardLink {
  txnId: string
  store: string
  no: string
  cents: number
  basis: Link['basis']
  reason: string
}

interface CardReconciliation {
  findings: Finding[]
  results: ReceiptResult[]
  links: CardLink[]
}

export interface Reconciliation extends CardReconciliation {
  bank: BankReconciliation
}

const FOURTEEN_DAYS = 14 * 86_400_000

function repeatedRefunds(ledger: Ledger, { paid }: Matches): Finding[] {
  const refunds = cardReceipts(ledger)
    .flatMap((receipt) =>
      (paid.get(receiptKey(receipt)) ?? []).map(({ txn }) => ({ receipt, txn })),
    )
    .filter(({ txn }) => txn.gross < 0)
    .toSorted((a, b) => a.txn.utc.localeCompare(b.txn.utc))
  return refunds.flatMap((a, index) =>
    refunds
      .slice(index + 1)
      .filter(
        (b) =>
          a.receipt !== b.receipt &&
          a.receipt.customer === b.receipt.customer &&
          a.txn.last4 === b.txn.last4 &&
          a.txn.gross === b.txn.gross &&
          Date.parse(b.txn.utc) - Date.parse(a.txn.utc) <= FOURTEEN_DAYS,
      )
      .map((b) =>
        createFinding({
          kind: 'same_refund_twice',
          level: 'check',
          store: b.txn.store,
          day: dayOf(b.txn.local),
          cents: b.txn.gross,
          detail: `Both refund card ${b.txn.last4}: ${dayOf(a.txn.local)} at ${a.txn.store} and ${dayOf(b.txn.local)} at ${b.txn.store}.`,
          customer: b.receipt.customer,
          subjects: [a, b].map(({ txn }) => ({ kind: 'txn', store: txn.store, id: txn.id })),
        }),
      ),
  )
}

const totalOf = (links: Link[]) => links.reduce((sum, { txn }) => sum + txn.gross, 0)

function surchargeFindings(ledger: Ledger, { paid }: Matches): Finding[] {
  const { setup } = ledger
  const cards = cardReceipts(ledger).flatMap((receipt) => {
    const withFee = surchargedAmount(receipt, setup)
    const links = paid.get(receiptKey(receipt))
    return withFee !== null && links ? [{ receipt, withFee, total: totalOf(links) }] : []
  })
  const unconfirmed = cards.filter(({ receipt }) => {
    const rules = setup.surcharges.filter(({ store }) => store === receipt.store)
    return (inForce(rules, dayOf(receipt.postedLocal))?.confirmedBy ?? null) === null
  })
  const byStore = Map.groupBy(unconfirmed, ({ receipt }) => receipt.store)
  return [...byStore].flatMap(([store, sales]) => {
    const exact = sales.filter(({ withFee, total }) => total === withFee)
    const others = sales.filter(({ withFee, total }) => total !== withFee && total > 0)
    const [first] = sales
    return first && exact.length > 0
      ? [
          createFinding({
            kind: 'surcharge',
            level: 'check',
            store,
            day: dayOf(first.receipt.postedLocal),
            cents: exact.reduce((sum, sale) => sum + sale.withFee - sale.receipt.cents, 0),
            label: `${exact.length} credit sales`,
            detail: `Charged above the receipt by the surcharge rule. Charged another amount: ${others.map(({ receipt }) => receipt.no).join(', ') || 'none'}.`,
            subjects: [],
          }),
        ]
      : []
  })
}

function changedReceipts(ledger: Ledger): Finding[] {
  return [...ledger.history.values()].flatMap((versions) => {
    const [before, after] = versions.slice(-2)
    return before && after
      ? [
          createFinding({
            kind: 'receipt_changed',
            level: 'check',
            store: after.store,
            day: dayOf(after.postedLocal),
            cents: after.cents - before.cents,
            detail: `${formatCents(before.cents)} became ${formatCents(after.cents)}.`,
            subjects: [{ kind: 'receipt', store: after.store, id: after.no }],
          }),
        ]
      : []
  })
}

function feeFindings(ledger: Ledger): Finding[] {
  return ledger.txns.flatMap((txn) => {
    const expected = expectedFee(txn, ledger.setup)
    return expected === null || expected === txn.fee
      ? []
      : [
          createFinding({
            kind: 'wrong_fee',
            level: 'action',
            store: txn.store,
            day: txn.batchDate,
            cents: expected - txn.fee,
            detail: `Charged ${formatCents(txn.fee)}, expected ${formatCents(expected)}.`,
            subjects: [{ kind: 'txn', store: txn.store, id: txn.id }],
          }),
        ]
  })
}

interface Settled {
  receipt: LedgerCard
  links: Link[]
  state: ReceiptState
  setup: Setup
}

function toResult({ receipt, links, state, setup }: Settled): ReceiptResult {
  const total = totalOf(links)
  const withFee = surchargedAmount(receipt, setup)
  const surcharged = links.length > 0 && withFee !== null && total !== receipt.cents
  return {
    store: receipt.store,
    no: receipt.no,
    fileId: receipt.fileId,
    line: receipt.line,
    state,
    booked: receipt.cents,
    charged: links.reduce((sum, { txn }) => sum + Math.max(txn.gross, 0), 0),
    refunded: links.reduce((sum, { txn }) => sum + Math.min(txn.gross, 0), 0),
    surcharge: surcharged ? withFee - receipt.cents : 0,
  }
}

function assertComplete(ledger: Ledger, { findings, results, links }: CardReconciliation): void {
  const linked = new Set(links.map(({ txnId }) => txnId))
  const reported = new Set(
    findings.flatMap(({ subjects }) =>
      subjects.filter(({ kind }) => kind === 'txn').map(({ id }) => id),
    ),
  )
  const lost = ledger.txns.filter(({ id }) => !linked.has(id) && !reported.has(id))
  if (lost.length > 0) {
    throw new Error(`Not linked or reported: ${lost.map(({ id }) => id).join(', ')}`)
  }
  const withFinding = new Set(
    findings.flatMap(({ subjects }) => subjects.map(({ store, id }) => `${store}|${id}`)),
  )
  const silent = results.filter(
    (result) => result.state !== 'settled' && !withFinding.has(receiptKey(result)),
  )
  if (silent.length > 0) {
    throw new Error(`Unpaid but not reported: ${silent.map(({ no }) => no).join(', ')}`)
  }
}

export function reconcile(ledger: Ledger): Reconciliation {
  const matches = new Matcher(ledger).run()
  const cards = cardReceipts(ledger)
  const linksOf = (receipt: LedgerCard) => matches.paid.get(receiptKey(receipt)) ?? []
  const tied = new Set(matches.ties.flatMap(({ receipts }) => receipts))
  const open = cards.filter((receipt) => linksOf(receipt).length === 0 && !tied.has(receipt))
  const reversals = pairReversals(open)
  const reversed = new Set(reversals.flat())
  const unpaid = openFindings(
    ledger,
    open.filter((receipt) => !reversed.has(receipt)),
  )
  const waiting = new Set(
    unpaid
      .filter(({ level }) => level === 'waiting')
      .flatMap(({ subjects }) => subjects.map(({ store, id }) => `${store}|${id}`)),
  )
  const stateOf = (receipt: LedgerCard): ReceiptState => {
    if (linksOf(receipt).length > 0) {
      return 'settled'
    }
    if (tied.has(receipt)) {
      return 'undecided'
    }
    if (reversed.has(receipt)) {
      return 'reversed'
    }
    return waiting.has(receiptKey(receipt)) ? 'waiting' : 'not_found'
  }
  const reconciliation: CardReconciliation = {
    findings: [
      ...cards.flatMap((receipt) => {
        const links = linksOf(receipt)
        return links.length > 0 ? linkedFindings(receipt, links, ledger.setup) : []
      }),
      ...reversals.map((pair) => reversalFinding(pair)),
      ...unpaid,
      ...matches.ties.flatMap((tie) => tieFinding(tie)),
      ...matches.orphans.map((txn) => orphanFinding(ledger, txn)),
      ...repeatedRefunds(ledger, matches),
      ...surchargeFindings(ledger, matches),
      ...changedReceipts(ledger),
      ...feeFindings(ledger),
    ],
    results: cards.map((receipt) =>
      toResult({
        receipt,
        links: linksOf(receipt),
        state: stateOf(receipt),
        setup: ledger.setup,
      }),
    ),
    links: cards.flatMap((receipt) =>
      linksOf(receipt).map(({ txn, basis, reason }) => ({
        txnId: txn.id,
        store: receipt.store,
        no: receipt.no,
        cents: txn.gross,
        basis,
        reason,
      })),
    ),
  }
  assertComplete(ledger, reconciliation)
  return { ...reconciliation, bank: reconcileBank(ledger, reconciliation.links) }
}
