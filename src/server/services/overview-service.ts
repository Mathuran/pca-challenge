import { isBankFinding } from '#/lib/recon/finding-kinds'
import type { Overview } from '#/lib/shared/overview'

import type { FileStore, RunStore } from './ports'
import { toFindingView, toSummary } from './views'

interface Stores {
  fileStore: FileStore
  runStore: RunStore
}

export function createOverviewService({ fileStore, runStore }: Stores) {
  return {
    async read(): Promise<Overview> {
      const [summary, files] = await Promise.all([runStore.summary(), fileStore.list()])
      const findings = summary ? await runStore.findings(summary.runId) : []
      return {
        summary: summary ? toSummary(summary) : null,
        files,
        findings: findings
          .filter(({ kind }) => !isBankFinding(kind))
          .map((finding) => toFindingView(finding)),
        depositProblems: findings.filter(
          ({ kind, level }) => isBankFinding(kind) && level === 'action',
        ).length,
      }
    },
  }
}
