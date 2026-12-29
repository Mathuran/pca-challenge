import { formatDay } from '#/lib/shared/dates'
import { formatCents } from '#/lib/shared/money'

import type { LedgerBankLine } from './bank-lines'
import { createFinding } from './finding-kinds'
import type { Finding, FindingInput, Subject } from './finding-kinds'
import type { Funding, FundingSource } from './funding'
import type { LedgerTxn } from './ledger'
import type { StoreBalance } from './store-balances'
import { daysBetween } from './time'

export interface BankFindingContext {
  through: string | null
  txns: LedgerTxn[]
  balances: StoreBalance[]
  fundings: Funding[]
}

const lineSubject = ({ key, owner }: LedgerBankLine): Subject => ({
  kind: 'bank_line',
  store: owner,
  id: key,
})

const describe = (line: LedgerBankLine) =>
  `${formatCents(line.cents)} on ${formatDay(line.postedDate)} in ${line.account}`

const daysLate = ({ due, lines }: Funding) =>
  Math.max(0, ...lines.map(({ postedDate }) => (due === null ? 0 : daysBetween(due, postedDate))))

function dueNote({ due, state }: Funding, through: string | null): string {
  const day = due === null ? 'unknown' : formatDay(due)
  if (state === 'no_file') {
    return `Due ${day}, but no loaded bank file covers that day.`
  }
  return through === null
    ? `Due ${day}. No bank file is loaded yet.`
    : `Due ${day}. Bank files are loaded through ${formatDay(through)}.`
}

function batchReport(
  funding: Funding,
  { through, fundings }: BankFindingContext,
): Pick<FindingInput, 'kind' | 'level' | 'detail'> | null {
  const { state, expected, received, lines, store } = funding
  const note = dueNote(funding, through)
  switch (state) {
    case 'different':
      return {
        kind: 'deposit_different',
        level: 'action',
        detail: `Processor ${formatCents(expected)}, bank ${formatCents(received)}: ${lines.map((line) => describe(line)).join(', ')}.`,
      }
    case 'not_due':
      return { kind: 'deposit_not_due', level: 'waiting', detail: note }
    case 'no_file':
      return { kind: 'bank_file_missing', level: 'action', detail: note }
    case 'missing': {
      const worst = Math.max(
        0,
        ...fundings
          .filter((other) => other.kind === 'batch' && other.state === 'received')
          .filter((other) => other.store === store)
          .map((other) => daysLate(other)),
      )
      const hint = worst > 0 ? ` Another ${store} batch came ${worst} days late.` : ''
      return { kind: 'deposit_missing', level: 'action', detail: `${note}${hint}` }
    }
    case 'received':
    case 'unexplained':
      return null
    default: {
      const exhaustive: never = state
      return exhaustive
    }
  }
}

interface BatchBase {
  store: string
  day: string
  label: string
  about: Subject[]
}

function wrongAccountFindings(
  { lines, sources, store }: Funding,
  { base, context }: { base: BatchBase; context: BankFindingContext },
): Finding[] {
  const ids = new Set(sources.map(({ id }) => id))
  const inBatch = new Map(
    context.txns.filter(({ batchId }) => ids.has(batchId)).map((txn) => [txn.id, txn]),
  )
  const others = context.balances
    .filter(({ sourceKind, sourceId }) => sourceKind === 'txn' && inBatch.has(sourceId))
    .filter(({ holder }) => holder === store)
    .map(
      ({ sourceId, owed, cents }) =>
        ` ${formatCents(cents)} of it (${sourceId}) belongs to ${owed}.`,
    )
  return lines
    .filter(({ owner }) => owner !== store)
    .map((line) =>
      createFinding({
        ...base,
        kind: 'deposit_wrong_account',
        level: 'action',
        cents: 0 - line.cents,
        detail: `${describe(line)}, which belongs to ${line.owner}.${others.join('')}`,
        subjects: [...base.about, lineSubject(line)],
        about: [...base.about, lineSubject(line)],
      }),
    )
}

function lateFindings(funding: Funding, base: BatchBase): Finding[] {
  const { due, sources, lines, store } = funding
  if (due === null || daysLate(funding) === 0) {
    return []
  }
  return sources.map((source: FundingSource) =>
    createFinding({
      ...base,
      kind: 'deposit_late',
      level: 'closed',
      day: source.day,
      label: `${store} batch ${source.day}`,
      cents: 0,
      detail: `${formatCents(source.cents)} was due ${formatDay(due)}. ${lines.map((line) => describe(line)).join(', ')}.`,
      about: [{ kind: 'batch', store, id: source.id }],
      subjects: [
        { kind: 'batch', store, id: source.id },
        ...lines.map((line) => lineSubject(line)),
      ],
    }),
  )
}

export function batchFindings(funding: Funding, context: BankFindingContext): Finding[] {
  const { sources, lines, store, expected, received } = funding
  const base: BatchBase = {
    store,
    day: sources[0]?.day ?? '',
    label: `${store} batch ${sources.map(({ day }) => day).join(', ')}`,
    about: sources.map(({ id }): Subject => ({ kind: 'batch', store, id })),
  }
  const report = batchReport(funding, context)
  return [
    ...(report
      ? [
          createFinding({
            ...base,
            ...report,
            cents: received - expected,
            subjects: [...base.about, ...lines.map((line) => lineSubject(line))],
          }),
        ]
      : []),
    ...wrongAccountFindings(funding, { base, context }),
    ...(funding.state === 'received' ? lateFindings(funding, base) : []),
  ]
}

export function disputeFindings({ sources, lines, store, received }: Funding): Finding[] {
  const [source] = sources
  if (!source) {
    return []
  }
  const about: Subject[] = [{ kind: 'txn', store, id: source.id }]
  const base = { store, day: source.day, label: source.id }
  return [
    createFinding({
      ...base,
      kind: received === 0 ? 'chargeback_won' : 'chargeback_open',
      level: received === 0 ? 'closed' : 'action',
      cents: received,
      detail: `${lines.map((line) => describe(line)).join(', ')}.`,
      about,
      subjects: [...about, ...lines.map((line) => lineSubject(line))],
    }),
    ...lines
      .filter(({ owner }) => owner !== store)
      .map((line) =>
        createFinding({
          ...base,
          kind: 'chargeback_wrong_account',
          level: 'action',
          cents: 0 - line.cents,
          detail: `${describe(line)}, which belongs to ${line.owner}.`,
          subjects: [...about, lineSubject(line)],
        }),
      ),
  ]
}

export function tillFindings(funding: Funding, { through }: BankFindingContext): Finding[] {
  const { sources, store, state, expected } = funding
  const [source] = sources
  if (!source || state === 'received') {
    return []
  }
  const kinds = {
    not_due: { kind: 'cash_not_due', level: 'waiting' },
    no_file: { kind: 'bank_file_missing', level: 'action' },
    missing: { kind: 'cash_different', level: 'action' },
  } as const
  const report = state === 'not_due' || state === 'no_file' ? kinds[state] : kinds.missing
  return [
    createFinding({
      ...report,
      store,
      day: source.day,
      label: `${store} ${source.day}`,
      cents: 0 - expected,
      detail: `The day's cash and checks come to ${formatCents(expected)}. ${dueNote(funding, through)}`,
      subjects: [{ kind: 'till_day', store, id: source.day }],
    }),
  ]
}

export function unknownFindings({ store, lines }: Funding): Finding[] {
  return lines.map((line) => {
    const base = {
      store,
      day: line.postedDate,
      cents: line.cents,
      detail: `${line.description}, ${describe(line)}.`,
      subjects: [lineSubject(line)],
    }
    if (line.description.startsWith('CARD SETTLEMENT ')) {
      return createFinding({
        ...base,
        kind: 'deposit_without_batch',
        level: 'action',
        label: line.postedDate,
      })
    }
    return line.description === 'COUNTER DEPOSIT'
      ? createFinding({
          ...base,
          kind: 'cash_without_receipts',
          level: 'action',
          label: line.postedDate,
        })
      : createFinding({
          ...base,
          kind: 'unrecognized_bank_line',
          level: 'check',
          label: line.description,
        })
  })
}
