import type { LedgerBankLine } from './bank-lines'
import { createFunding, postingDay, unpaidState } from './funding'
import type { Funding } from './funding'
import type { Ledger } from './ledger'
import { dayOf } from './time'

export interface Dispute {
  store: string
  txnId: string
  line: LedgerBankLine
}

export function disputeFundings(disputes: Dispute[]): Funding[] {
  return [...Map.groupBy(disputes, ({ txnId }) => txnId)].flatMap(([txnId, group]) => {
    const [first] = group
    if (!first) {
      return []
    }
    const lines = group.map(({ line }) => line)
    const total = lines.reduce((sum, { cents }) => sum + cents, 0)
    return [
      createFunding({
        store: first.store,
        kind: 'dispute',
        due: null,
        state: total === 0 ? 'received' : 'different',
        sources: [{ id: txnId, day: first.line.postedDate, cents: 0 }],
        lines,
      }),
    ]
  })
}

function tillDays(ledger: Ledger) {
  const receipts = ledger.receipts.filter(({ tender }) => tender !== 'CARD')
  const byDay = Map.groupBy(receipts, ({ store, postedLocal }) => `${store}|${dayOf(postedLocal)}`)
  return [...byDay]
    .flatMap(([id, rows]) => {
      const [first] = rows
      const cents = rows.reduce((sum, row) => sum + row.cents, 0)
      return first && cents !== 0
        ? [{ id, store: first.store, day: dayOf(first.postedLocal), cents }]
        : []
    })
    .toSorted((a, b) => a.id.localeCompare(b.id))
}

export function counterFundings(ledger: Ledger, deposits: LedgerBankLine[]): Funding[] {
  const left = new Set(deposits)
  const fundings = tillDays(ledger).map(({ id, store, day, cents }) => {
    const due = postingDay(store, day, ledger.setup)
    const line = [...left].find(
      (deposit) => deposit.owner === store && deposit.postedDate === due && deposit.cents === cents,
    )
    if (line) {
      left.delete(line)
    }
    return createFunding({
      store,
      kind: 'till_day',
      due,
      state: line ? 'received' : unpaidState(due, ledger.bank),
      sources: [{ id, day, cents }],
      lines: line ? [line] : [],
    })
  })
  return [...fundings, ...unknownFundings([...left])]
}

export function unknownFundings(lines: LedgerBankLine[]): Funding[] {
  return lines.map((line) =>
    createFunding({
      store: line.owner,
      kind: 'unknown',
      due: null,
      state: 'unexplained',
      lines: [line],
    }),
  )
}
