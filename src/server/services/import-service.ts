import { explainChanges } from '#/lib/recon/changes'
import { findConflicts } from '#/lib/recon/conflicts'
import type { LoadedFile } from '#/lib/recon/facts'
import { buildLedger } from '#/lib/recon/ledger'
import { readFile } from '#/lib/recon/read-file'
import { reconcile } from '#/lib/recon/reconcile'
import type { Setup } from '#/lib/recon/setup'
import type { HeldFileChoice, UploadOutcome } from '#/lib/shared/overview'

import { lastRunWithOtherFiles } from './load-history'
import type { FileStore, NewFile, RunComparison, RunStore, SetupStore, StatusChange } from './ports'

interface Stores {
  setupStore: SetupStore
  fileStore: FileStore
  runStore: RunStore
}

interface Upload {
  name: string
  text: string
  sha256: string
}

const UNSAVED_ID = Number.MAX_SAFE_INTEGER - 1000

async function toUpload(file: File): Promise<Upload> {
  const bytes = await file.arrayBuffer()
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const sha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  return { name: file.name, text: new TextDecoder().decode(bytes), sha256 }
}

interface Batch {
  setup: Setup
  known: Set<string>
  loaded: LoadedFile[]
  accepted: NewFile[]
}

function decide({ name, text, sha256 }: Upload, batch: Batch): UploadOutcome {
  if (batch.known.has(sha256)) {
    return { name, outcome: 'already loaded', messages: [] }
  }
  const result = readFile({ name, text }, batch.setup)
  if (result.kind === 'refused') {
    return { name, outcome: 'refused', messages: result.problems }
  }
  const file: LoadedFile = { ...result.file, id: UNSAVED_ID + batch.accepted.length }
  const messages = findConflicts(file, batch.loaded).map(
    ({ fileName, problem }) => `${fileName}: ${problem}.`,
  )
  const held = messages.length > 0
  batch.known.add(sha256)
  batch.loaded.push(file)
  batch.accepted.push({
    file: result.file,
    sha256,
    status: held ? 'held' : 'active',
    reason: held ? messages.join(' ') : 'Loaded',
  })
  return { name, outcome: held ? 'held' : 'loaded', messages }
}

export function createImportService({ setupStore, fileStore, runStore }: Stores) {
  async function runAndPublish(): Promise<void> {
    const [setup, files, history] = await Promise.all([
      setupStore.read(),
      fileStore.load('active'),
      runStore.history(),
    ])
    const result = reconcile(buildLedger(files, setup))
    const previous = lastRunWithOtherFiles(
      history,
      files.map(({ id }) => id),
    )
    const comparison: RunComparison | null = previous && {
      runId: previous.runId,
      changes: explainChanges({
        baseline: await fileStore.loadByIds(previous.fileIds),
        current: files,
        setup,
        result,
      }),
    }
    await runStore.publish(result, { files, setup, comparison })
  }

  return {
    recalculate: runAndPublish,

    async importFiles(files: File[]): Promise<UploadOutcome[]> {
      const uploads = await Promise.all(files.map((file) => toUpload(file)))
      const [setup, known, loaded] = await Promise.all([
        setupStore.read(),
        fileStore.knownHashes(uploads.map(({ sha256 }) => sha256)),
        fileStore.load('active', 'held'),
      ])
      const accepted: NewFile[] = []
      const outcomes = uploads.map((upload) => decide(upload, { setup, known, loaded, accepted }))
      if (accepted.length > 0) {
        await fileStore.save(accepted)
      }
      if (accepted.some(({ status }) => status === 'active')) {
        await runAndPublish()
      }
      return outcomes
    },

    async resolveHeldFile(fileId: number, choice: HeldFileChoice): Promise<void> {
      const [held, active] = await Promise.all([fileStore.load('held'), fileStore.load('active')])
      const file = held.find(({ id }) => id === fileId)
      if (!file) {
        throw new Error('This file is no longer waiting for a decision')
      }
      if (choice === 'discard') {
        await fileStore.setStatus([
          { fileId, status: 'withdrawn', reason: 'Discarded by the operator', replacedBy: null },
        ])
        return
      }
      const replaced = findConflicts(file, active).map((conflict): StatusChange => ({
        fileId: conflict.fileId,
        status: 'withdrawn',
        reason: `Replaced by ${file.name}`,
        replacedBy: fileId,
      }))
      await fileStore.setStatus([
        ...replaced,
        { fileId, status: 'active', reason: 'Chosen by the operator', replacedBy: null },
      ])
      await runAndPublish()
    },
  }
}
