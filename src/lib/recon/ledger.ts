import { collectBankActivity } from './bank-lines'
import type { BankActivity } from './bank-lines'
import type { CardReceipt, LoadedFile, Receipt, Txn } from './facts'
import { sameReceipt } from './read-file'
import { inForce, timeZoneOf } from './setup'
import type { Setup } from './setup'
import { addDays, dayOf, minuteOfDay, utcToLocal } from './time'

type Current<Row> = Row & { fileId: number }
export type LedgerCard = Current<CardReceipt>
export type LedgerTxn = Txn & { store: string; local: string }

export interface Ledger {
  setup: Setup
  receipts: Current<Receipt>[]
  history: Map<string, Current<Receipt>[]>
  txns: LedgerTxn[]
  batchesThrough: string | null
  batchDays: Set<string>
  bank: BankActivity
}

export const receiptKey = ({ store, no }: { store: string; no: string }) => `${store}|${no}`

function byAge(a: LoadedFile, b: LoadedFile): number {
  return a.dataThrough.localeCompare(b.dataThrough) || a.id - b.id
}

function collectReceipts(files: LoadedFile[]): Map<string, Current<Receipt>[]> {
  const history = new Map<string, Current<Receipt>[]>()
  for (const file of files) {
    for (const row of file.kind === 'cashiering' ? file.rows : []) {
      const versions = history.get(receiptKey(row)) ?? []
      const latest = versions.at(-1)
      if (!latest || !sameReceipt(latest, row)) {
        versions.push({ ...row, fileId: file.id })
      }
      history.set(receiptKey(row), versions)
    }
  }
  return history
}

function collectTxns(files: LoadedFile[], setup: Setup): LedgerTxn[] {
  const txns = new Map<string, LedgerTxn>()
  for (const file of files) {
    for (const row of file.kind === 'processor' ? file.rows : []) {
      const store = inForce(
        setup.merchants.filter(({ merchantId }) => merchantId === row.merchantId),
        row.batchDate,
      )?.store
      if (store === undefined) {
        throw new Error(`Merchant ${row.merchantId} has no store on ${row.batchDate}`)
      }
      txns.set(row.id, {
        ...row,
        reference: row.reference ?? txns.get(row.id)?.reference ?? null,
        store,
        local: utcToLocal(row.utc, timeZoneOf(setup, store)),
      })
    }
  }
  return [...txns.values()]
}

export function buildLedger(files: LoadedFile[], setup: Setup): Ledger {
  const ordered = files.toSorted(byAge)
  const history = collectReceipts(ordered)
  const txns = collectTxns(ordered, setup)
  return {
    setup,
    history,
    receipts: [...history.values()].flatMap((versions) => versions.slice(-1)),
    txns,
    bank: collectBankActivity(ordered, setup),
    batchesThrough:
      txns
        .map(({ batchDate }) => batchDate)
        .toSorted()
        .at(-1) ?? null,
    batchDays: new Set(txns.map(({ store, batchDate }) => `${store}|${batchDate}`)),
  }
}

export function cardReceipts(ledger: Ledger): LedgerCard[] {
  return ledger.receipts.filter((receipt) => receipt.tender === 'CARD')
}

export function surchargedAmount(receipt: LedgerCard, setup: Setup): number | null {
  const rule = inForce(
    setup.surcharges.filter(
      ({ store, cardKind }) => store === receipt.store && cardKind === receipt.cardKind,
    ),
    dayOf(receipt.postedLocal),
  )
  if (!rule) {
    return null
  }
  const size = Math.floor((Math.abs(receipt.cents) * (10_000 + rule.basisPoints) + 5000) / 10_000)
  return receipt.cents < 0 ? 0 - size : size
}

export function expectedFee(txn: LedgerTxn, setup: Setup): number | null {
  if (txn.kind === 'REFUND') {
    return 0
  }
  const rule = inForce(
    setup.fees.filter(({ merchantId }) => merchantId === txn.merchantId),
    txn.batchDate,
  )
  return rule ? Math.floor((txn.gross * rule.basisPoints + 5000) / 10_000) + rule.fixedCents : null
}

export function expectedBatchDay(receipt: LedgerCard, setup: Setup): string {
  const day = dayOf(receipt.postedLocal)
  const rule = inForce(
    setup.settlement.filter(({ store }) => store === receipt.store),
    day,
  )
  const closes = rule?.closesMinute ?? 1440
  return minuteOfDay(receipt.postedLocal) >= closes ? addDays(day, 1) : day
}
