import { isBankFinding } from '#/lib/recon/finding-kinds'
import { formatDay } from '#/lib/shared/dates'
import type {
  BalanceView,
  DepositStatus,
  DepositView,
  DepositsOverview,
} from '#/lib/shared/deposits'

import type { RunStore, StoredBalance, StoredDeposit } from './ports'
import { toFindingView, toSummary } from './views'

function statusOf({ state, lines, due }: StoredDeposit): DepositStatus {
  if (lines.some(({ heldBy }) => heldBy !== null)) {
    return 'wrong_account'
  }
  const isLate = lines.some(({ postedDate }) => postedDate > due)
  return state === 'received' && isLate ? 'late' : state
}

function toDepositView({ state, ...deposit }: StoredDeposit): DepositView {
  return { ...deposit, status: statusOf({ state, ...deposit }) }
}

function causeOf({ holder, owed, charge, ...balance }: StoredBalance): string {
  if (balance.sourceKind === 'bank_line') {
    const day = balance.postedDate === null ? '' : ` on ${formatDay(balance.postedDate)}`
    return `A deposit for ${owed} landed in ${holder}'s account${day}`
  }
  const { receipt, sourceId } = balance
  return charge !== null && charge < 0
    ? `${receipt} was refunded through ${owed} (${sourceId})`
    : `${receipt} was charged through ${holder} (${sourceId})`
}

function toBalanceView(balance: StoredBalance): BalanceView {
  const { sourceId, holder, owed, cents, basis } = balance
  return {
    id: sourceId,
    holder,
    owed,
    cents,
    cause: causeOf(balance),
    inferred: basis === 'inferred',
  }
}

const countBatches = (deposits: DepositView[], statuses: DepositStatus[]) =>
  deposits
    .filter(({ status }) => statuses.includes(status))
    .reduce((count, { days }) => count + days.length, 0)

export function createDepositService({ runStore }: { runStore: RunStore }) {
  return {
    async read(): Promise<DepositsOverview> {
      const summary = await runStore.summary()
      if (!summary) {
        return {
          summary: null,
          batchesDue: 0,
          batchesCorrect: 0,
          deposits: [],
          balances: [],
          findings: [],
        }
      }
      const [stored, balances, findings] = await Promise.all([
        runStore.deposits(summary.runId),
        runStore.balances(summary.runId),
        runStore.findings(summary.runId),
      ])
      const deposits = stored.map((deposit) => toDepositView(deposit))
      const correct = countBatches(deposits, ['received', 'late'])
      return {
        summary: toSummary(summary),
        batchesCorrect: correct,
        batchesDue: correct + countBatches(deposits, ['different', 'wrong_account', 'missing']),
        deposits,
        balances: balances.map((balance) => toBalanceView(balance)),
        findings: findings
          .filter(({ kind }) => isBankFinding(kind))
          .map((finding) => toFindingView(finding)),
      }
    },
  }
}
