import type { LedgerBankLine } from './bank-lines'
import { createFunding, postingDay, sumCents, unpaidState } from './funding'
import type { Funding, FundingSource } from './funding'
import type { Ledger } from './ledger'

interface Batch extends FundingSource {
  store: string
  due: string
}

const MOST_BATCHES_PER_DEPOSIT = 3

function batchesOf(ledger: Ledger): Batch[] {
  return [...Map.groupBy(ledger.txns, ({ batchId }) => batchId)]
    .flatMap(([id, txns]) => {
      const [first] = txns
      return first
        ? [
            {
              id,
              store: first.store,
              day: first.batchDate,
              due: postingDay(first.store, first.batchDate, ledger.setup),
              cents: txns.reduce((sum, { net }) => sum + net, 0),
            },
          ]
        : []
    })
    .toSorted((a, b) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id))
}

function findSum(batches: Batch[], size: number, cents: number): Batch[] | null {
  if (size === 0) {
    return cents === 0 ? [] : null
  }
  for (const [index, batch] of batches.entries()) {
    const rest = findSum(batches.slice(index + 1), size - 1, cents - batch.cents)
    if (rest) {
      return [batch, ...rest]
    }
  }
  return null
}

const toSources = (batches: Batch[]): FundingSource[] =>
  batches.map(({ id, day, cents }) => ({ id, day, cents }))

const latestDue = (batches: Batch[]) =>
  batches
    .map(({ due }) => due)
    .toSorted()
    .at(-1) ?? null

export class BatchDeposits {
  private readonly ledger: Ledger
  private readonly store: string
  private readonly batches: Set<Batch>
  private readonly lines: Set<LedgerBankLine>
  private readonly fundings: Funding[] = []

  constructor(ledger: Ledger, store: string, lines: LedgerBankLine[]) {
    this.ledger = ledger
    this.store = store
    this.batches = new Set(batchesOf(ledger).filter((batch) => batch.store === store))
    this.lines = new Set(lines)
  }

  run(): Funding[] {
    for (const batch of [...this.batches].filter(({ cents }) => cents === 0)) {
      this.settle([batch], [], 'received')
    }
    for (let size = 1; size <= MOST_BATCHES_PER_DEPOSIT; size += 1) {
      this.matchExactly(size)
    }
    this.matchByDueDay()
    for (const line of this.lines) {
      this.settle([], [line], 'unexplained')
    }
    return this.fundings
  }

  private settle(batches: Batch[], lines: LedgerBankLine[], state: Funding['state']): void {
    this.fundings.push(
      createFunding({
        store: this.store,
        kind: batches.length > 0 ? 'batch' : 'unknown',
        due: latestDue(batches),
        state,
        sources: toSources(batches),
        lines,
      }),
    )
    for (const batch of batches) {
      this.batches.delete(batch)
    }
    for (const line of lines) {
      this.lines.delete(line)
    }
  }

  private matchExactly(size: number): void {
    for (const line of this.lines) {
      const due = [...this.batches].filter((batch) => batch.due <= line.postedDate)
      const paid = findSum(due, size, line.cents)
      if (paid) {
        this.settle(paid, [line], 'received')
      }
    }
  }

  private matchByDueDay(): void {
    const byDue = Map.groupBy([...this.batches], ({ due }) => due)
    for (const [due, batches] of byDue) {
      const lines = [...this.lines].filter(({ postedDate }) => postedDate === due)
      if (lines.length === 0) {
        for (const batch of batches) {
          this.settle([batch], [], unpaidState(due, this.ledger.bank))
        }
      } else {
        this.settle(
          batches,
          lines,
          sumCents(lines) === sumCents(batches) ? 'received' : 'different',
        )
      }
    }
  }
}
