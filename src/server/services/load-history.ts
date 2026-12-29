import type { RunRecord } from './ports'

const sameFiles = (a: number[], b: number[]) => new Set(a).symmetricDifference(new Set(b)).size === 0

export function lastRunWithOtherFiles(history: RunRecord[], fileIds: number[]): RunRecord | null {
  return history.findLast((run) => !sameFiles(run.fileIds, fileIds)) ?? null
}

export interface Load {
  run: RunRecord
  previous: RunRecord | null
}

export function loadsOf(history: RunRecord[]): Load[] {
  const latest = history.filter((run, index) => {
    const next = history[index + 1]
    return !next || !sameFiles(run.fileIds, next.fileIds)
  })
  return latest.map((run, index) => ({ run, previous: latest[index - 1] ?? null }))
}
