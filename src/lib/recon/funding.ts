import { expectedPosting } from './bank-calendar'
import type { BankActivity, LedgerBankLine } from './bank-lines'
import { inForce } from './setup'
import type { Setup } from './setup'

type FundingState = 'not_due' | 'no_file' | 'missing' | 'received' | 'different' | 'unexplained'

export interface FundingSource {
  id: string
  day: string
  cents: number
}

export interface Funding {
  id: string
  store: string
  kind: 'batch' | 'till_day' | 'dispute' | 'unknown'
  due: string | null
  state: FundingState
  expected: number
  received: number
  sources: FundingSource[]
  lines: LedgerBankLine[]
}

export const sumCents = (rows: { cents: number }[]) =>
  rows.reduce((sum, { cents }) => sum + cents, 0)

type FundingInput = Pick<Funding, 'store' | 'kind' | 'due' | 'state'> &
  Partial<Pick<Funding, 'sources' | 'lines'>>

export function createFunding({ sources = [], lines = [], ...input }: FundingInput): Funding {
  const first = sources[0]?.id ?? lines[0]?.key ?? ''
  return {
    ...input,
    id: `${input.kind}|${first}`,
    expected: sumCents(sources),
    received: sumCents(lines),
    sources,
    lines,
  }
}

export function postingDay(store: string, day: string, setup: Setup): string {
  const rules = setup.settlement.filter((rule) => rule.store === store)
  return expectedPosting(day, inForce(rules, day)?.postingDays ?? 1)
}

export function unpaidState(due: string, bank: BankActivity): 'not_due' | 'no_file' | 'missing' {
  if (bank.through === null || due > bank.through) {
    return 'not_due'
  }
  return bank.covers(due) ? 'missing' : 'no_file'
}
