import { formatDay } from '#/lib/shared/dates'
import type { BalanceView, DepositStatus, DepositView } from '#/lib/shared/deposits'

import type { StoredBalance, StoredDeposit } from './ports'

function statusOf({ state, lines, due }: StoredDeposit): DepositStatus {
  if (lines.some(({ heldBy }) => heldBy !== null)) {
    return 'wrong_account'
  }
  const isLate = lines.some(({ postedDate }) => postedDate > due)
  return state === 'received' && isLate ? 'late' : state
}

export function toDepositView({ state, ...deposit }: StoredDeposit): DepositView {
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

export function toBalanceView(balance: StoredBalance): BalanceView {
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
