import type { LoadedFile } from '#/lib/recon/facts'
import type { Reconciliation } from '#/lib/recon/reconcile'
import type { Setup } from '#/lib/recon/setup'
import type { FileStatus } from '#/lib/shared/overview'

import type { FileStore, RunStore, SetupStore } from '../ports'

interface MemoryFile {
  file: LoadedFile
  sha256: string
  status: FileStatus
}

export function createMemoryStores(setup: Setup) {
  const files: MemoryFile[] = []
  const runs: Reconciliation[] = []

  const setupStore: SetupStore = { read: () => Promise.resolve(setup) }

  const fileStore: FileStore = {
    list: () => Promise.resolve([]),
    load: (...statuses) =>
      Promise.resolve(
        files.filter(({ status }) => statuses.includes(status)).map(({ file }) => file),
      ),
    knownHashes: (hashes) =>
      Promise.resolve(
        new Set(files.map(({ sha256 }) => sha256).filter((hash) => hashes.includes(hash))),
      ),
    save: (added) => {
      for (const { file, sha256, status } of added) {
        files.push({ file: Object.assign(file, { id: files.length + 1 }), sha256, status })
      }
      return Promise.resolve()
    },
    setStatus: (changes) => {
      for (const { fileId, status } of changes) {
        for (const stored of files.filter(({ file }) => file.id === fileId)) {
          stored.status = status
        }
      }
      return Promise.resolve()
    },
  }

  const runStore: RunStore = {
    publish: (reconciliation) => {
      runs.push(reconciliation)
      return Promise.resolve()
    },
    summary: () => Promise.resolve(null),
    findings: () => Promise.resolve([]),
    deposits: () => Promise.resolve([]),
    balances: () => Promise.resolve([]),
  }

  return { files, runs, stores: { setupStore, fileStore, runStore } }
}
