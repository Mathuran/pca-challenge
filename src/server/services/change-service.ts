import { FINDING_KINDS } from '#/lib/recon/finding-kinds'
import type { ChangeView, ChangesOverview, LoadView } from '#/lib/shared/changes'
import { formatDay } from '#/lib/shared/dates'
import type { FileRecord } from '#/lib/shared/overview'

import { loadsOf } from './load-history'
import type { Load } from './load-history'
import type { FileStore, RunStore, StoredChange } from './ports'
import { toSummary } from './views'

interface Stores {
  fileStore: FileStore
  runStore: RunStore
}

const nameFile = ({ name, dataFrom, dataThrough }: FileRecord) =>
  `${name}, ${formatDay(dataFrom)} to ${formatDay(dataThrough)}`

function toLoadView({ run, previous }: Load, files: FileRecord[]): LoadView {
  const [now, before] = [new Set(run.fileIds), new Set(previous?.fileIds)]
  const added = files.filter(({ id }) => now.has(id) && !before.has(id))
  const removed = files.filter(({ id }) => before.has(id) && !now.has(id))
  const touched = [...added, ...removed]
  return {
    runId: run.runId,
    files: added.map((file) => nameFile(file)),
    removedFiles: removed.map((file) => nameFile(file)),
    from: touched.map(({ dataFrom }) => dataFrom).toSorted()[0] ?? '',
    through:
      touched
        .map(({ dataThrough }) => dataThrough)
        .toSorted()
        .at(-1) ?? '',
  }
}

function toChangeView(change: StoredChange, files: FileRecord[]): ChangeView {
  const { beforeKind, beforeLevel, beforeCents, afterKind, afterLevel, afterCents } = change
  const causes = new Set(change.fileIds)
  return {
    key: change.key,
    change: change.change,
    store: change.store,
    label: change.label,
    before:
      beforeKind === null || beforeLevel === null || beforeCents === null
        ? null
        : { title: FINDING_KINDS[beforeKind].title, level: beforeLevel, cents: beforeCents },
    after:
      afterKind === null || afterLevel === null || afterCents === null
        ? null
        : {
            title: FINDING_KINDS[afterKind].title,
            level: afterLevel,
            cents: afterCents,
            label: change.afterLabel ?? change.label,
            detail: change.detail ?? '',
            nextStep: change.nextStep ?? '',
          },
    files: files.filter(({ id }) => causes.has(id)).map((file) => nameFile(file)),
  }
}

function stateOf(load: Load | undefined): ChangesOverview['state'] {
  if (!load) {
    return 'nothing_loaded'
  }
  if (!load.previous) {
    return 'first_load'
  }
  return load.run.comparedTo === null ? 'not_recorded' : 'compared'
}

export function createChangeService({ fileStore, runStore }: Stores) {
  return {
    async read(runId: number | null): Promise<ChangesOverview> {
      const [summary, history, files] = await Promise.all([
        runStore.summary(),
        runStore.history(),
        fileStore.list(),
      ])
      const loads = loadsOf(history)
      const selected = loads.find(({ run }) => run.runId === runId) ?? loads.at(-1)
      const state = stateOf(selected)
      const changes =
        selected && state === 'compared' ? await runStore.changes(selected.run.runId) : []
      return {
        outdated: summary !== null && toSummary(summary).outdated,
        loads: loads.map((load) => toLoadView(load, files)).toReversed(),
        selected: selected ? toLoadView(selected, files) : null,
        state,
        changes: changes.map((change) => toChangeView(change, files)),
      }
    },
  }
}
