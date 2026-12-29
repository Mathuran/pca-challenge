import type { FindingView, Summary } from './overview'

export type DepositStatus =
  | 'received'
  | 'late'
  | 'different'
  | 'wrong_account'
  | 'missing'
  | 'not_due'
  | 'no_file'

interface DepositLine {
  account: string
  postedDate: string
  cents: number
  heldBy: string | null
}

export interface DepositView {
  id: string
  store: string
  days: string[]
  due: string
  expected: number
  received: number
  status: DepositStatus
  lines: DepositLine[]
}

export interface BalanceView {
  id: string
  holder: string
  owed: string
  cents: number
  cause: string
  inferred: boolean
}

export interface DepositsOverview {
  summary: Summary | null
  batchesDue: number
  batchesCorrect: number
  deposits: DepositView[]
  balances: BalanceView[]
  findings: FindingView[]
}
