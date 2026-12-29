import { FINDING_KINDS, isBankFinding } from '#/lib/recon/finding-kinds'
import { ENGINE_VERSION } from '#/lib/recon/reconcile'
import type { FindingView, Summary } from '#/lib/shared/overview'

import type { StoredFinding, StoredSummary } from './ports'

export function toFindingView({ kind, ...finding }: StoredFinding): FindingView {
  return { ...finding, bank: isBankFinding(kind), title: FINDING_KINDS[kind].title }
}

export function toSummary({ engineVersion, ...summary }: StoredSummary): Summary {
  return { ...summary, outdated: engineVersion !== ENGINE_VERSION }
}
