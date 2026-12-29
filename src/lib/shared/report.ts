import type { BalanceView, DepositView } from './deposits'
import type { FileRecord, FindingView, Summary } from './overview'

export interface StoreView {
  id: string
  city: string
  account: string | null
  sales: number
  checked: number
  correct: number
}

interface LoadCounts {
  opened: number
  changed: number
  cleared: number
}

export interface Report {
  summary: Summary | null
  from: string | null
  stores: StoreView[]
  files: FileRecord[]
  findings: FindingView[]
  deposits: DepositView[]
  balances: BalanceView[]
  newKeys: string[]
  lastLoad: LoadCounts | null
}

export interface Header {
  from: string | null
  through: string | null
  bankThrough: string | null
  outdated: boolean
  firstStore: string | null
}

export const atStake = (findings: FindingView[]) =>
  findings.reduce((sum, { cents }) => sum + Math.abs(cents), 0)

export function recordName(label: string, title = ''): string {
  const batch = /^\w+ batch \d{4}-(\d\d)-(\d\d)$/u.exec(label)
  if (batch) {
    return `Batch ${batch[1]}/${batch[2]}`
  }
  return title.startsWith('One of these') ? label.replaceAll(', ', ' or ') : label
}

export const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`
