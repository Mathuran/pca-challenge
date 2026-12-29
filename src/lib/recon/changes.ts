import type { ChangeKind } from '#/lib/shared/changes'

import type { LoadedFile } from './facts'
import type { Finding } from './finding-kinds'
import { buildLedger } from './ledger'
import { reconcile } from './reconcile'
import type { Reconciliation } from './reconcile'
import type { Setup } from './setup'

interface FindingChange {
  key: string
  change: ChangeKind
  before: Finding | null
  after: Finding | null
}

export interface ExplainedChange extends FindingChange {
  fileIds: number[]
}

type ByKey = Map<string, Finding>

const allFindings = ({ findings, bank }: Reconciliation) => [...findings, ...bank.findings]
const byKey = (findings: Finding[]): ByKey => new Map(findings.map((each) => [each.key, each]))
const isProblem = ({ level }: Finding) => level === 'action' || level === 'check'
const sameOutcome = (a: Finding, b: Finding) => a.level === b.level && a.cents === b.cents

function recordsOf({ subjects }: Finding): string[] {
  return subjects
    .filter(({ kind }) => kind !== 'bank_line')
    .map(({ kind, store, id }) => `${kind}|${store}|${id}`)
}

function preference(before: Finding, after: Finding): number {
  if (after.kind === before.kind) {
    return 0
  }
  return isProblem(after) ? 1 : 2
}

function successorOf(before: Finding, added: Finding[]): Finding | null {
  const records = new Set(recordsOf(before))
  const related = added.filter((after) => recordsOf(after).some((record) => records.has(record)))
  return related.toSorted((a, b) => preference(before, a) - preference(before, b)).at(0) ?? null
}

function changeOf(before: Finding, after: Finding | null): FindingChange[] {
  const base = { key: before.key, before, after }
  if (isProblem(before)) {
    if (after && isProblem(after)) {
      const same = after.kind === before.kind && sameOutcome(before, after)
      return same ? [] : [{ ...base, change: 'changed' }]
    }
    return [{ ...base, change: 'cleared' }]
  }
  if (before.level !== 'waiting' || after?.level === 'waiting') {
    return []
  }
  return [{ ...base, change: after && isProblem(after) ? 'opened' : 'arrived' }]
}

function compareFindings(earlier: Finding[], later: Finding[]): FindingChange[] {
  const [old, current] = [byKey(earlier), byKey(later)]
  const added = later.filter(({ key }) => !old.has(key))
  const pairs = earlier.map((before) => ({
    before,
    after: current.get(before.key) ?? successorOf(before, added),
  }))
  const followed = new Set(pairs.map(({ after }) => after))
  return [
    ...pairs.flatMap(({ before, after }) => changeOf(before, after)),
    ...added
      .filter((after) => isProblem(after) && !followed.has(after))
      .map((after): FindingChange => ({ key: after.key, change: 'opened', before: null, after })),
  ]
}

function outcomeIn(findings: ByKey, { before, after }: FindingChange): string {
  const found = findings.get(after?.key ?? before?.key ?? '')
  return found ? `${found.level}|${found.cents}` : 'none'
}

const idsOf = (files: LoadedFile[]) => new Set(files.map(({ id }) => id))

interface Comparison {
  baseline: LoadedFile[]
  current: LoadedFile[]
  setup: Setup
  result: Reconciliation
}

export function explainChanges(comparison: Comparison): ExplainedChange[] {
  const { baseline, current, setup, result } = comparison
  const run = (files: LoadedFile[]) => allFindings(reconcile(buildLedger(files, setup)))
  const later = allFindings(result)
  const changes = compareFindings(run(baseline), later)
  if (changes.length === 0) {
    return []
  }
  const [baselineIds, currentIds] = [idsOf(baseline), idsOf(current)]
  const added = current.filter(({ id }) => !baselineIds.has(id))
  const removed = baseline.filter(({ id }) => !currentIds.has(id))
  const trials = [
    ...added.map((file) => ({ file, files: current.filter((other) => other !== file) })),
    ...removed.map((file) => ({ file, files: [...current, file] })),
  ].map(({ file, files }) => ({ id: file.id, findings: byKey(run(files)) }))
  const actual = byKey(later)
  return changes.map((change) =>
    Object.assign(change, {
      fileIds: trials
        .filter(({ findings }) => outcomeIn(findings, change) !== outcomeIn(actual, change))
        .map(({ id }) => id),
    }),
  )
}
