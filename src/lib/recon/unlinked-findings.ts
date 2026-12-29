import { formatCents } from '#/lib/shared/money'

import { createFinding } from './finding-kinds'
import type { Finding } from './finding-kinds'
import { expectedBatchDay } from './ledger'
import type { Ledger, LedgerCard, LedgerTxn } from './ledger'
import type { Tie } from './match'
import { receiptSubject, txnSubject } from './subjects'
import { dayOf } from './time'

export function pairReversals(open: LedgerCard[]): [LedgerCard, LedgerCard][] {
  const used = new Set<LedgerCard>()
  return open.flatMap((sale) => {
    const undo = open.find(
      (receipt) =>
        sale.cents > 0 &&
        receipt.cents === 0 - sale.cents &&
        receipt.postedUtc >= sale.postedUtc &&
        receipt.store === sale.store &&
        receipt.last4 === sale.last4 &&
        !used.has(receipt),
    )
    if (!undo) {
      return []
    }
    used.add(undo)
    return [[sale, undo] satisfies [LedgerCard, LedgerCard]]
  })
}

export function reversalFinding([sale, undo]: [LedgerCard, LedgerCard]): Finding {
  const sameCustomer = sale.customer === undo.customer
  const sameDay = dayOf(sale.postedLocal) === dayOf(undo.postedLocal)
  const shared = `Customers ${sale.customer} and ${undo.customer} share last 4 ${sale.last4}.`
  return createFinding({
    kind: sameCustomer ? 'sale_reversed' : 'offsetting_customers',
    level: sameCustomer && sameDay ? 'closed' : 'check',
    store: sale.store,
    day: dayOf(sale.postedLocal),
    cents: 0 - sale.cents,
    detail: `No charge or refund found at the processor.${sameCustomer ? '' : ` ${shared}`}`,
    customer: sale.customer,
    subjects: [receiptSubject(sale), receiptSubject(undo)],
  })
}

function openFinding(receipt: LedgerCard, waitingFor: string | null, through: string): Finding {
  const missing = receipt.cents > 0 ? 'no_charge_found' : 'no_refund_found'
  return createFinding({
    kind: waitingFor === null ? missing : 'not_settled_yet',
    level: waitingFor === null ? 'action' : 'waiting',
    store: receipt.store,
    day: dayOf(receipt.postedLocal),
    cents: 0 - receipt.cents,
    detail:
      waitingFor === null
        ? `Rung up ${receipt.postedLocal.replace('T', ' ').slice(0, 16)}. Processor files are loaded through ${through}.`
        : `Due in the ${waitingFor} batch, which is not loaded yet.`,
    customer: receipt.customer,
    subjects: [receiptSubject(receipt)],
  })
}

export function openFindings(ledger: Ledger, open: LedgerCard[]): Finding[] {
  const through = ledger.batchesThrough ?? ''
  const dueDay = (receipt: LedgerCard) => expectedBatchDay(receipt, ledger.setup)
  const isWaiting = (receipt: LedgerCard) => dueDay(receipt) > through
  const batchKey = (receipt: LedgerCard) => `${receipt.store}|${dueDay(receipt)}`
  const noBatch = open.filter(
    (receipt) => !isWaiting(receipt) && !ledger.batchDays.has(batchKey(receipt)),
  )
  const missing = Map.groupBy(noBatch, batchKey)
  return [
    ...open
      .filter((receipt) => !noBatch.includes(receipt))
      .map((receipt) => openFinding(receipt, isWaiting(receipt) ? dueDay(receipt) : null, through)),
    ...[...missing.values()].flatMap((receipts) => {
      const [first] = receipts
      return first
        ? [
            createFinding({
              kind: 'batch_missing',
              level: 'action',
              store: first.store,
              day: dueDay(first),
              cents: 0 - receipts.reduce((sum, { cents }) => sum + cents, 0),
              label: `${first.store} batch ${dueDay(first)}`,
              detail: `${receipts.length} receipts are waiting for it.`,
              subjects: receipts.map((receipt) => receiptSubject(receipt)),
            }),
          ]
        : []
    }),
  ]
}

export function tieFinding({ receipts, txns }: Tie): Finding[] {
  const [first] = receipts
  if (!first) {
    return []
  }
  const cents =
    txns.reduce((sum, { gross }) => sum + gross, 0) -
    receipts.reduce((sum, receipt) => sum + receipt.cents, 0)
  const customers = [...new Set(receipts.map(({ customer }) => customer))].toSorted()
  return [
    createFinding({
      kind: customers.length === 1 ? 'tie_same_customer' : 'tie_different_customers',
      level: cents === 0 ? 'check' : 'action',
      store: first.store,
      day: dayOf(first.postedLocal),
      cents,
      detail: `${receipts.length} receipts of ${formatCents(first.cents)} on card ${first.last4}, but ${txns.length} at the processor (${txns.map(({ id }) => id).join(', ')}).`,
      customer: customers.join(' and '),
      label: receipts.map(({ no }) => no).join(', '),
      subjects: [
        ...receipts.map((receipt) => receiptSubject(receipt)),
        ...txns.map((txn) => txnSubject(txn)),
      ],
    }),
  ]
}

const names = (found: { no: string }[]) => found.map(({ no }) => no).join(', ') || 'none'

function searchNote(ledger: Ledger, txn: LedgerTxn): string {
  const receipts = [...ledger.history.values()].flat()
  const near = receipts.filter(
    ({ store, postedUtc }) =>
      store === txn.store && Math.abs(Date.parse(postedUtc) - Date.parse(txn.utc)) <= 900_000,
  )
  return `Receipts for the same amount: ${names(receipts.filter(({ cents }) => cents === txn.gross))}. Same last 4: ${names(receipts.filter(({ last4 }) => last4 === txn.last4))}. Within 15 minutes: ${names(near)}.`
}

const receiptNumber = (no: string) => /^(.*?)(\d+)$/u.exec(no)

function isOlderReceipt(ledger: Ledger, txn: LedgerTxn): boolean {
  const [, prefix, digits] = receiptNumber(txn.reference ?? '') ?? []
  const known = ledger.receipts
    .filter(({ store }) => store === txn.store)
    .flatMap(({ no }) => {
      const [, knownPrefix, knownDigits] = receiptNumber(no) ?? []
      return knownPrefix === prefix ? [Number(knownDigits)] : []
    })
  return known.length > 0 && Number(digits) < Math.min(...known)
}

export function orphanFinding(ledger: Ledger, txn: LedgerTxn): Finding {
  const where = `Card ${txn.last4} on ${txn.local.replace('T', ' ').slice(0, 16)}, reference ${txn.reference ?? 'blank'}.`
  const shared = {
    store: txn.store,
    day: dayOf(txn.local),
    cents: txn.gross,
    subjects: [txnSubject(txn)],
  }
  const booked = ledger.receipts.find(({ no }) => no === txn.reference)
  if (booked) {
    return createFinding({
      ...shared,
      kind:
        booked.tender === 'CHECK' ? 'card_money_on_check_receipt' : 'card_money_on_cash_receipt',
      level: 'action',
      detail: `${where} Booked as ${formatCents(booked.cents)} ${booked.tender.toLowerCase()}.`,
    })
  }
  if (isOlderReceipt(ledger, txn)) {
    return createFinding({ ...shared, kind: 'older_receipt', level: 'check', detail: where })
  }
  return createFinding({
    ...shared,
    kind: 'no_receipt',
    level: 'action',
    detail: `${where} ${searchNote(ledger, txn)}`,
  })
}
