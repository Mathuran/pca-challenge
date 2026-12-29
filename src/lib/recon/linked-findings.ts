import { formatCents } from '#/lib/shared/money'

import { createFinding } from './finding-kinds'
import type { Finding, FindingInput } from './finding-kinds'
import { expectedBatchDay, surchargedAmount } from './ledger'
import type { LedgerCard } from './ledger'
import type { Link } from './match'
import type { Setup } from './setup'
import { receiptSubject, txnSubject } from './subjects'
import { dayOf, daysBetween } from './time'

type Report = Pick<FindingInput, 'kind' | 'level' | 'cents' | 'detail'>

function typingHint(booked: number, charged: number): string {
  const a = String(Math.abs(booked)).split('')
  const b = String(Math.abs(charged)).split('')
  if (a.toSorted().join('') === b.toSorted().join('')) {
    return ' Same digits in a different order, so probably a typing error.'
  }
  const different = a.filter((digit, index) => digit !== b[index]).length
  return a.length === b.length && different === 1
    ? ' One digit differs, so possibly a typing error.'
    : ''
}

function differenceKind(receipt: LedgerCard, difference: number): FindingInput['kind'] {
  if (receipt.cents < 0) {
    return difference < 0 ? 'refunded_too_much' : 'refunded_too_little'
  }
  return difference < 0 ? 'underpaid' : 'overcharged'
}

interface Amounts {
  receipt: LedgerCard
  links: Link[]
  withFee: number | null
  total: number
  target: number
}

function repeatedReport({ receipt, links, withFee, total, target }: Amounts): Report | null {
  const full = links.filter(({ txn }) => txn.gross === receipt.cents || txn.gross === withFee)
  if (full.length < 2) {
    return null
  }
  const ids = links.map(({ txn }) => txn.id).join(', ')
  if (receipt.cents < 0) {
    return { kind: 'refunded_twice', level: 'action', cents: total - target, detail: `${ids}.` }
  }
  if (total !== target) {
    return { kind: 'charged_twice', level: 'action', cents: total - target, detail: `${ids}.` }
  }
  const lost = full.slice(1).reduce((sum, { txn }) => sum + txn.fee, 0)
  return {
    kind: 'charged_twice_refunded',
    level: 'closed',
    cents: 0 - lost,
    detail: `${ids}. The ${formatCents(lost)} fee was not returned.`,
  }
}

function amountReport(amounts: Amounts): Report | null {
  const { receipt, links, withFee, total, target } = amounts
  const repeated = repeatedReport(amounts)
  if (repeated || total === target) {
    return repeated
  }
  const ids = links.map(({ txn }) => txn.id).join(', ')
  const refunded =
    receipt.cents > 0 ? links.reduce((sum, { txn }) => sum + Math.min(txn.gross, 0), 0) : 0
  if (refunded < 0 && (total - refunded === receipt.cents || total - refunded === withFee)) {
    return {
      kind: 'refund_without_receipt',
      level: 'check',
      cents: refunded,
      detail: `${ids}. Charged in full, then ${formatCents(0 - refunded)} refunded.`,
    }
  }
  const surcharge = withFee === null ? '' : ` ${formatCents(withFee)} expected with the surcharge.`
  return {
    kind: differenceKind(receipt, total - target),
    level: 'action',
    cents: total - target,
    detail: `Receipt ${formatCents(receipt.cents)}, processor ${formatCents(total)} (${ids}).${surcharge}${typingHint(receipt.cents, total)}`,
  }
}

function linkReports(receipt: LedgerCard, link: Link, split: boolean): Report[] {
  const { txn, basis, reason } = link
  const inferred = basis === 'inferred'
  const why = `${txn.id} has no reference. Matched on ${reason}.`
  const reports: Report[] = []
  if (txn.store !== receipt.store) {
    reports.push({
      kind: 'wrong_store',
      level: inferred ? 'check' : 'action',
      cents: 0 - txn.net,
      detail: `${txn.id} went through ${txn.store}.${inferred ? ` ${why}` : ''}`,
    })
  } else if (inferred) {
    reports.push({ kind: 'inferred_match', level: 'check', cents: txn.gross, detail: why })
  }
  if (txn.last4 !== receipt.last4 && !split) {
    const refund = txn.gross < 0
    reports.push({
      kind: refund ? 'refund_other_card' : 'different_card',
      level: refund ? 'action' : 'check',
      cents: txn.gross,
      detail: `The receipt says ${receipt.last4}. ${txn.id} says ${txn.last4}.`,
    })
  }
  return reports
}

export function linkedFindings(receipt: LedgerCard, links: Link[], setup: Setup): Finding[] {
  const withFee = surchargedAmount(receipt, setup)
  const total = links.reduce((sum, { txn }) => sum + txn.gross, 0)
  const settledInFull = total === receipt.cents || total === withFee
  const target = settledInFull ? total : (withFee ?? receipt.cents)
  const amount = amountReport({ receipt, links, withFee, total, target })
  const split =
    links.length > 1 && links.every(({ txn }) => txn.gross > 0 && txn.gross < receipt.cents)
  const reports = [
    ...(amount ? [amount] : []),
    ...links.flatMap((link) => linkReports(receipt, link, split)),
  ]
  const [first] = links
  const late = first ? daysBetween(expectedBatchDay(receipt, setup), first.txn.batchDate) : 0
  if (first && late > 0) {
    reports.push({
      kind: 'settled_late',
      level: 'closed',
      cents: 0,
      detail: `${first.txn.id} settled ${late} days after expected.`,
    })
  }
  return reports.map((report) =>
    createFinding({
      ...report,
      store: receipt.store,
      day: dayOf(receipt.postedLocal),
      customer: receipt.customer,
      subjects: [receiptSubject(receipt), ...links.map(({ txn }) => txnSubject(txn))],
      label: receipt.no,
    }),
  )
}
