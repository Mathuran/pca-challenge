import { z } from 'zod'

import { readCsv } from './csv'
import type { CsvRow } from './csv'
import { bankLineSchema, receiptSchema, txnSchema } from './facts'
import type { BankLine, FileContents, ParsedFile, Receipt } from './facts'
import {
  BANK_HEADER,
  PROCESSOR_HEADER,
  SPLIT_TIME_HEADER,
  STANDARD_HEADER,
  bankRow,
  processorRow,
  receiptLayout,
} from './file-layouts'
import { timeZoneOf } from './setup'
import type { Setup } from './setup'
import { dayOf, localToUtc } from './time'

export const PARSER_VERSION = '1'

export type ReadResult =
  | { kind: 'read'; file: ParsedFile }
  | { kind: 'refused'; name: string; problems: string[] }

interface Source {
  line: number
  raw: string
  record: Record<string, string>
}

function issuesOf(line: number, error: z.ZodError): string[] {
  return error.issues.map(({ path, message }) =>
    `Line ${line}: ${path.join('.')} ${message}`.replace('  ', ' '),
  )
}

class Problems {
  readonly list: string[] = []

  keep<Row>(line: number, result: z.ZodSafeParseResult<Row>): Row[] {
    if (result.success) {
      return [result.data]
    }
    this.list.push(...issuesOf(line, result.error))
    return []
  }
}

function readReceipts(sources: Source[], store: string, context: ReadContext): Receipt[] {
  const { problems, setup, header } = context
  const timeZone = timeZoneOf(setup, store)
  const layout = receiptLayout(header)
  return sources.flatMap(({ line, raw, record }) =>
    problems.keep(line, layout.safeParse(record)).flatMap((row) => {
      if (row.storeInFile !== null && row.storeInFile !== store) {
        problems.list.push(`Line ${line}: store ${row.storeInFile} is in the file for ${store}`)
      }
      const known = z.iso.datetime({ local: true }).safeParse(row.postedLocal).success
      const postedUtc = known ? localToUtc(row.postedLocal, timeZone) : ''
      return problems.keep(line, receiptSchema.safeParse({ ...row, store, postedUtc, line, raw }))
    }),
  )
}

function splitReceipts(rows: Receipt[]): string[] {
  const first = new Map<string, Receipt>()
  return rows.flatMap((row) => {
    const earlier = first.get(row.no)
    first.set(row.no, earlier ?? row)
    return earlier && !sameReceipt(earlier, row)
      ? [`Line ${row.line}: receipt ${row.no} is also on line ${earlier.line} with other details`]
      : []
  })
}

const receiptContent = (row: Receipt) =>
  JSON.stringify([
    row.store,
    row.no,
    row.postedLocal,
    row.customer,
    row.tender,
    row.cardKind,
    row.last4,
    row.cents,
    row.document,
  ])

export function sameReceipt(a: Receipt, b: Receipt): boolean {
  return receiptContent(a) === receiptContent(b)
}

function numberCopies(rows: Omit<BankLine, 'copyNo'>[]): BankLine[] {
  const seen = new Map<string, number>()
  return rows.map((row) => {
    const key = JSON.stringify([row.postedDate, row.account, row.description, row.cents])
    const copyNo = (seen.get(key) ?? 0) + 1
    seen.set(key, copyNo)
    return { ...row, copyNo }
  })
}

interface ReadContext {
  name: string
  header: string
  setup: Setup
  problems: Problems
}

function readContents(sources: Source[], context: ReadContext): FileContents | null {
  const { header, name, problems, setup } = context
  if (header === STANDARD_HEADER || header === SPLIT_TIME_HEADER) {
    const store = /cashiering_(\w+)\.csv$/iu.exec(name)?.[1] ?? ''
    if (!setup.stores.some(({ id }) => id === store)) {
      problems.list.push('The file name must say which store it is for, like cashiering_A1.csv')
      return null
    }
    const rows = readReceipts(sources, store, context)
    problems.list.push(...splitReceipts(rows))
    return { kind: 'cashiering', store, rows }
  }
  if (header === PROCESSOR_HEADER) {
    const rows = sources.flatMap(({ line, raw, record }) =>
      problems
        .keep(line, processorRow.safeParse(record))
        .flatMap((row) => problems.keep(line, txnSchema.safeParse({ ...row, line, raw }))),
    )
    const known = new Set(setup.merchants.map(({ merchantId }) => merchantId))
    for (const { line, merchantId } of rows.filter((row) => !known.has(row.merchantId))) {
      problems.list.push(`Line ${line}: merchant ${merchantId} is not set up`)
    }
    for (const [batchId, txns] of Map.groupBy(rows, (row) => row.batchId)) {
      if (new Set(txns.map(({ merchantId }) => merchantId)).size > 1) {
        problems.list.push(`Batch ${batchId} has transactions for more than one merchant`)
      }
    }
    return { kind: 'processor', rows }
  }
  if (header === BANK_HEADER) {
    const rows = sources.flatMap(({ line, raw, record }) =>
      problems
        .keep(line, bankRow.safeParse(record))
        .flatMap((row) =>
          problems.keep(
            line,
            bankLineSchema.omit({ copyNo: true }).safeParse({ ...row, line, raw }),
          ),
        ),
    )
    const known = new Set(setup.accounts.map(({ account }) => account))
    for (const { line, account } of rows.filter((row) => !known.has(row.account))) {
      problems.list.push(`Line ${line}: bank account ${account} is not set up`)
    }
    return { kind: 'bank', rows: numberCopies(rows) }
  }
  problems.list.push(
    'These columns are not recognized. Upload a cashiering, processor or bank file',
  )
  return null
}

function daysIn(contents: FileContents): string[] {
  switch (contents.kind) {
    case 'cashiering':
      return contents.rows.map(({ postedLocal }) => dayOf(postedLocal))
    case 'processor':
      return contents.rows.map(({ batchDate }) => batchDate)
    case 'bank':
      return contents.rows.map(({ postedDate }) => postedDate)
    default: {
      const exhaustive: never = contents
      return exhaustive
    }
  }
}

function toSource({ line, raw, cells }: CsvRow, columns: string[]): Source {
  return {
    line,
    raw,
    record: Object.fromEntries(columns.map((column, index) => [column, cells[index] ?? ''])),
  }
}

export function readFile(input: { name: string; text: string }, setup: Setup): ReadResult {
  const { name, text } = input
  const csv = readCsv(text)
  const [head, ...body] = csv.rows
  const columns = head?.cells ?? []
  const problems = new Problems()
  problems.list.push(...csv.problems)
  for (const { line } of body.filter(({ cells }) => cells.length !== columns.length)) {
    problems.list.push(`Line ${line}: expected ${columns.length} columns`)
  }
  const contents = readContents(
    body.map((row) => toSource(row, columns)),
    { name, setup, problems, header: columns.join(',') },
  )
  const days = contents ? daysIn(contents).toSorted() : []
  const [dataFrom] = days
  const dataThrough = days.at(-1)
  if (
    contents &&
    problems.list.length === 0 &&
    dataFrom !== undefined &&
    dataThrough !== undefined
  ) {
    return { kind: 'read', file: { name, dataFrom, dataThrough, ...contents } }
  }
  return {
    kind: 'refused',
    name,
    problems: problems.list.length > 0 ? problems.list : ['The file has no rows'],
  }
}
