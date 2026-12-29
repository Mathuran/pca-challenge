import { batchFindings, disputeFindings, tillFindings, unknownFindings } from './bank-findings'
import type { BankFindingContext } from './bank-findings'
import type { LedgerBankLine } from './bank-lines'
import { BatchDeposits } from './batch-deposits'
import type { Finding } from './finding-kinds'
import type { Funding } from './funding'
import type { Ledger } from './ledger'
import { counterFundings, disputeFundings, unknownFundings } from './other-deposits'
import type { Dispute } from './other-deposits'
import { inForce } from './setup'
import { chargeBalances, depositBalances } from './store-balances'
import type { StoreBalance } from './store-balances'

export interface BankReconciliation {
  findings: Finding[]
  fundings: Funding[]
  balances: StoreBalance[]
}

interface SortedLines {
  settlements: { store: string; line: LedgerBankLine }[]
  counter: LedgerBankLine[]
  disputes: Dispute[]
  unknown: LedgerBankLine[]
}

function sortLines({ bank, setup }: Ledger): SortedLines {
  const sorted: SortedLines = { settlements: [], counter: [], disputes: [], unknown: [] }
  for (const line of bank.lines) {
    const [, merchantId] = /^CARD SETTLEMENT (\S+)$/u.exec(line.description) ?? []
    const [, txnId, disputedAt] = /^CHARGEBACK .*?(\S+) (\S+)$/u.exec(line.description) ?? []
    const merchants = setup.merchants.filter(
      (rule) => rule.merchantId === (merchantId ?? disputedAt),
    )
    const store = inForce(merchants, line.postedDate)?.store
    if (line.description === 'COUNTER DEPOSIT') {
      sorted.counter.push(line)
    } else if (store === undefined) {
      sorted.unknown.push(line)
    } else if (txnId === undefined) {
      sorted.settlements.push({ store, line })
    } else {
      sorted.disputes.push({ store, txnId, line })
    }
  }
  return sorted
}

function assertEveryLineUsedOnce({ bank, txns }: Ledger, fundings: Funding[]): void {
  const used = fundings.flatMap(({ lines }) => lines.map(({ key }) => key))
  if (used.length !== bank.lines.length || new Set(used).size !== used.length) {
    throw new Error(`${bank.lines.length} bank lines, but ${used.length} were used`)
  }
  const batches = fundings.filter(({ kind }) => kind === 'batch')
  const expected = batches.reduce((sum, funding) => sum + funding.expected, 0)
  const net = txns.reduce((sum, txn) => sum + txn.net, 0)
  if (expected !== net) {
    throw new Error(`Batches add up to ${expected}, but transactions to ${net}`)
  }
}

function findingsOf(funding: Funding, context: BankFindingContext): Finding[] {
  switch (funding.kind) {
    case 'batch':
      return batchFindings(funding, context)
    case 'dispute':
      return disputeFindings(funding)
    case 'till_day':
      return tillFindings(funding, context)
    case 'unknown':
      return unknownFindings(funding)
    default: {
      const exhaustive: never = funding.kind
      return exhaustive
    }
  }
}

export function reconcileBank(
  ledger: Ledger,
  links: { txnId: string; store: string }[],
): BankReconciliation {
  const { settlements, counter, disputes, unknown } = sortLines(ledger)
  const fundings = [
    ...ledger.setup.stores.flatMap(({ id }) => {
      const lines = settlements.filter(({ store }) => store === id).map(({ line }) => line)
      return new BatchDeposits(ledger, id, lines).run()
    }),
    ...disputeFundings(disputes),
    ...counterFundings(ledger, counter),
    ...unknownFundings(unknown),
  ]
  assertEveryLineUsedOnce(ledger, fundings)
  const balances = [...chargeBalances(links, ledger.txns), ...depositBalances(fundings)]
  const context = { through: ledger.bank.through, txns: ledger.txns, balances, fundings }
  return {
    fundings,
    balances,
    findings: fundings.flatMap((funding) => findingsOf(funding, context)),
  }
}
