import type { LoadedFile, ParsedFile } from '#/lib/recon/facts'
import type { FindingKind } from '#/lib/recon/finding-kinds'
import type { Reconciliation } from '#/lib/recon/reconcile'
import type { Setup } from '#/lib/recon/setup'
import type { DepositStatus, DepositView } from '#/lib/shared/deposits'
import type { FileRecord, FileStatus, FindingView, Summary } from '#/lib/shared/overview'

export interface NewFile {
  file: ParsedFile
  sha256: string
  status: FileStatus
  reason: string
}

export interface StatusChange {
  fileId: number
  status: FileStatus
  reason: string
  replacedBy: number | null
}

export interface SetupStore {
  read: () => Promise<Setup>
}

export interface FileStore {
  list: () => Promise<FileRecord[]>
  load: (...statuses: FileStatus[]) => Promise<LoadedFile[]>
  knownHashes: (hashes: string[]) => Promise<Set<string>>
  save: (files: NewFile[]) => Promise<void>
  setStatus: (changes: StatusChange[]) => Promise<void>
}

export type StoredFinding = Omit<FindingView, 'title'> & { kind: FindingKind }

export type StoredSummary = Omit<Summary, 'outdated'> & { engineVersion: string }

export type StoredDeposit = Omit<DepositView, 'status'> & {
  state: Exclude<DepositStatus, 'late' | 'wrong_account'>
}

export interface StoredBalance {
  holder: string
  owed: string
  cents: number
  sourceKind: 'txn' | 'bank_line'
  sourceId: string
  receipt: string | null
  basis: string | null
  charge: number | null
  postedDate: string | null
  account: string | null
}

export interface RunStore {
  publish: (
    reconciliation: Reconciliation,
    inputs: { files: LoadedFile[]; setup: Setup },
  ) => Promise<void>
  summary: () => Promise<StoredSummary | null>
  findings: (runId: number) => Promise<StoredFinding[]>
  deposits: (runId: number) => Promise<StoredDeposit[]>
  balances: (runId: number) => Promise<StoredBalance[]>
}
