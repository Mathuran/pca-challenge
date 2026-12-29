import { cardReceipts, receiptKey, surchargedAmount } from './ledger'
import type { Ledger, LedgerCard, LedgerTxn } from './ledger'

type Basis = 'reference' | 'details' | 'inferred'

export interface Link {
  txn: LedgerTxn
  basis: Basis
  reason: string
}

export interface Tie {
  receipts: LedgerCard[]
  txns: LedgerTxn[]
}

export interface Matches {
  paid: Map<string, Link[]>
  ties: Tie[]
  orphans: LedgerTxn[]
}

interface Pass {
  earliest: number
  latest: number
  anyStore: boolean
  basis: Basis
  reason: string
}

const MINUTE = 60_000
const DAY = 1440 * MINUTE

const LATE: Pass = {
  earliest: -DAY,
  latest: 10 * DAY,
  anyStore: false,
  basis: 'inferred',
  reason: 'same store, card and amount, with an unusual delay',
}

const PASSES: Pass[] = [
  {
    earliest: 0,
    latest: 5 * MINUTE,
    anyStore: false,
    basis: 'details',
    reason: 'same store, card, amount and time',
  },
  LATE,
  {
    earliest: 0,
    latest: 5 * MINUTE,
    anyStore: true,
    basis: 'inferred',
    reason: 'same card, amount and time, but another store',
  },
  {
    earliest: -DAY,
    latest: 10 * DAY,
    anyStore: true,
    basis: 'inferred',
    reason: 'same card and amount, but another store and an unusual delay',
  },
]

function addLink(paid: Map<string, Link[]>, receipt: LedgerCard, link: Link): void {
  const key = receiptKey(receipt)
  paid.set(key, [...(paid.get(key) ?? []), link])
}

function connected<Item>(start: Item, neighborsOf: (item: Item) => Item[]): Item[] {
  const found = new Set([start])
  for (const item of found) {
    neighborsOf(item).forEach((neighbor) => {
      found.add(neighbor)
    })
  }
  return [...found]
}

export class Matcher {
  private readonly ledger: Ledger
  private readonly cards: LedgerCard[]
  private readonly paid = new Map<string, Link[]>()
  private readonly ties: Tie[] = []

  constructor(ledger: Ledger) {
    this.ledger = ledger
    this.cards = cardReceipts(ledger)
  }

  run(): Matches {
    const unreferenced = this.followReferences()
    this.moveRefunds()
    let loose = unreferenced.filter(({ reference }) => reference === null)
    for (const pass of PASSES) {
      loose = this.matchDetails(loose, pass)
    }
    const dangling = unreferenced.filter(({ reference }) => reference !== null)
    return { paid: this.paid, ties: this.ties, orphans: [...dangling, ...loose] }
  }

  private open(): LedgerCard[] {
    return this.cards.filter((receipt) => !this.paid.has(receiptKey(receipt)))
  }

  private fits(receipt: LedgerCard, txn: LedgerTxn, pass: Pass): boolean {
    const lag = Date.parse(txn.utc) - Date.parse(receipt.postedUtc)
    return (
      (pass.anyStore || receipt.store === txn.store) &&
      receipt.last4 === txn.last4 &&
      (txn.gross === receipt.cents || txn.gross === surchargedAmount(receipt, this.ledger.setup)) &&
      lag >= pass.earliest &&
      lag <= pass.latest
    )
  }

  private followReferences(): LedgerTxn[] {
    const byNumber = Map.groupBy(this.cards, ({ no }) => no)
    return this.ledger.txns.filter((txn) => {
      const named = byNumber.get(txn.reference ?? '') ?? []
      const receipt = named.find(({ store }) => store === txn.store) ?? named.at(0)
      if (!receipt) {
        return true
      }
      addLink(this.paid, receipt, { txn, basis: 'reference', reason: 'processor reference' })
      return false
    })
  }

  private moveRefunds(): void {
    for (const sale of this.cards.filter(({ cents }) => cents > 0)) {
      const key = receiptKey(sale)
      for (const link of (this.paid.get(key) ?? []).filter(({ txn }) => txn.gross < 0)) {
        const [refund, ...others] = this.open().filter(
          (receipt) => receipt.cents < 0 && this.fits(receipt, link.txn, LATE),
        )
        if (refund && others.length === 0) {
          this.paid.set(
            key,
            (this.paid.get(key) ?? []).filter((each) => each !== link),
          )
          addLink(this.paid, refund, link)
        }
      }
    }
  }

  private matchDetails(loose: LedgerTxn[], pass: Pass): LedgerTxn[] {
    const open = this.open()
    const options = new Map(
      loose.map((txn) => [txn, open.filter((receipt) => this.fits(receipt, txn, pass))]),
    )
    const wanted = new Map(
      open.map((receipt) => [
        receipt,
        loose.filter((txn) => options.get(txn)?.includes(receipt) === true),
      ]),
    )
    const remaining = loose.filter((txn) => {
      const [receipt, ...others] = options.get(txn) ?? []
      if (!receipt || others.length > 0 || wanted.get(receipt)?.length !== 1) {
        return true
      }
      addLink(this.paid, receipt, { txn, basis: pass.basis, reason: pass.reason })
      return false
    })
    return this.setAsideTies(remaining, options, wanted)
  }

  private setAsideTies(
    loose: LedgerTxn[],
    options: Map<LedgerTxn, LedgerCard[]>,
    wanted: Map<LedgerCard, LedgerTxn[]>,
  ): LedgerTxn[] {
    const tied = new Set<LedgerTxn>()
    const rivalsOf = (txn: LedgerTxn) =>
      (options.get(txn) ?? []).flatMap((receipt) => wanted.get(receipt) ?? [])
    for (const start of loose.filter((txn) => rivalsOf(txn).length > 0)) {
      if (!tied.has(start)) {
        const txns = connected(start, rivalsOf)
        const receipts = new Set(txns.flatMap((txn) => options.get(txn) ?? []))
        this.ties.push({ receipts: [...receipts], txns })
        txns.forEach((txn) => {
          tied.add(txn)
        })
      }
    }
    return loose.filter((txn) => !tied.has(txn))
  }
}
