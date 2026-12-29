import type { Subject } from './finding-kinds'
import type { LedgerCard, LedgerTxn } from './ledger'

export const receiptSubject = ({ store, no }: LedgerCard): Subject => ({
  kind: 'receipt',
  store,
  id: no,
})

export const txnSubject = ({ store, id }: LedgerTxn): Subject => ({ kind: 'txn', store, id })
