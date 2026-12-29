import type { BankLine, LoadedFile, Receipt, Txn } from './facts'
import { sameReceipt } from './read-file'

export interface Conflict {
  fileId: number
  fileName: string
  problem: string
}

function receiptProblem(a: Receipt[], b: Receipt[]): string | null {
  const earlier = new Map(b.map((row) => [row.no, row]))
  const changed = a.filter((row) => {
    const other = earlier.get(row.no)
    return other !== undefined && !sameReceipt(row, other)
  })
  return changed.length > 0
    ? `Both files end on the same day but disagree about ${changed.map(({ no }) => no).join(', ')}`
    : null
}

const txnContent = (row: Txn) =>
  JSON.stringify([row.batchId, row.merchantId, row.last4, row.utc, row.kind, row.gross, row.fee])

function sameTxn(a: Txn, b: Txn): boolean {
  const sameReference = a.reference === null || b.reference === null || a.reference === b.reference
  return sameReference && txnContent(a) === txnContent(b)
}

function txnProblem(a: Txn[], b: Txn[]): string | null {
  const earlier = new Map(b.map((row) => [row.id, row]))
  const changed = a.filter((row) => {
    const other = earlier.get(row.id)
    return other !== undefined && !sameTxn(row, other)
  })
  return changed.length > 0
    ? `The processor changed ${changed.map(({ id }) => id).join(', ')} between these files`
    : null
}

const dayKey = (row: BankLine) => `${row.account}|${row.postedDate}`
const lineKey = (row: BankLine) =>
  JSON.stringify([dayKey(row), row.description, row.cents, row.copyNo])

function bankProblem(later: BankLine[], earlier: BankLine[]): string | null {
  const days = new Set(later.map((row) => dayKey(row)))
  const lines = new Set(later.map((row) => lineKey(row)))
  const gone = earlier.filter((row) => days.has(dayKey(row)) && !lines.has(lineKey(row)))
  return gone.length > 0
    ? `${gone.length} bank lines for the same days are missing from the newer file`
    : null
}

function isNewer(a: LoadedFile, b: LoadedFile): boolean {
  return a.dataThrough === b.dataThrough ? a.id > b.id : a.dataThrough > b.dataThrough
}

function problemBetween(a: LoadedFile, b: LoadedFile): string | null {
  if (a.kind === 'cashiering' && b.kind === 'cashiering') {
    return a.store === b.store && a.dataThrough === b.dataThrough
      ? receiptProblem(a.rows, b.rows)
      : null
  }
  if (a.kind === 'processor' && b.kind === 'processor') {
    return txnProblem(a.rows, b.rows)
  }
  if (a.kind === 'bank' && b.kind === 'bank') {
    return isNewer(a, b) ? bankProblem(a.rows, b.rows) : bankProblem(b.rows, a.rows)
  }
  return null
}

export function findConflicts(file: LoadedFile, others: LoadedFile[]): Conflict[] {
  return others.flatMap((other) => {
    const problem = problemBetween(file, other)
    return problem === null ? [] : [{ fileId: other.id, fileName: other.name, problem }]
  })
}
