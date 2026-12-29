import type { Funding } from './funding'
import type { LedgerTxn } from './ledger'

export interface StoreBalance {
  holder: string
  owed: string
  sourceKind: 'txn' | 'bank_line'
  sourceId: string
  cents: number
}

interface Movement {
  landedAt: string
  belongsTo: string
  cents: number
}

function toBalance(
  { landedAt, belongsTo, cents }: Movement,
  source: Pick<StoreBalance, 'sourceKind' | 'sourceId'>,
): StoreBalance[] {
  if (landedAt === belongsTo || cents === 0) {
    return []
  }
  const [holder, owed] = cents > 0 ? [landedAt, belongsTo] : [belongsTo, landedAt]
  return [{ holder, owed, cents: Math.abs(cents), ...source }]
}

export function chargeBalances(
  links: { txnId: string; store: string }[],
  txns: LedgerTxn[],
): StoreBalance[] {
  const byId = new Map(txns.map((txn) => [txn.id, txn]))
  return links.flatMap(({ txnId, store }) => {
    const txn = byId.get(txnId)
    return txn
      ? toBalance(
          { landedAt: txn.store, belongsTo: store, cents: txn.net },
          { sourceKind: 'txn', sourceId: txnId },
        )
      : []
  })
}

export function depositBalances(fundings: Funding[]): StoreBalance[] {
  return fundings.flatMap(({ store, lines }) =>
    lines.flatMap(({ owner, cents, key }) =>
      toBalance(
        { landedAt: owner, belongsTo: store, cents },
        { sourceKind: 'bank_line', sourceId: key },
      ),
    ),
  )
}
