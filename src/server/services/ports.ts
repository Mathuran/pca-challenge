import type { ExplainedChange } from '#/lib/recon/changes'
import type { LoadedFile, ParsedFile } from '#/lib/recon/facts'
import type { FindingKind } from '#/lib/recon/finding-kinds'
import type { Reconciliation } from '#/lib/recon/reconcile'
import type { Setup } from '#/lib/recon/setup'
import type { ChangeKind } from '#/lib/shared/changes'
import type { DepositStatus, DepositView } from '#/lib/shared/deposits'
import type { FileRecord, FileStatus, FindingView, Level, Summary } from '#/lib/shared/overview'
import type { StoreView } from '#/lib/shared/report'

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
  loadByIds: (ids: number[]) => Promise<LoadedFile[]>
  load: (...statuses: FileStatus[]) => Promise<LoadedFile[]>
  knownHashes: (hashes: string[]) => Promise<Set<string>>
  save: (files: NewFile[]) => Promise<void>
  setStatus: (changes: StatusChange[]) => Promise<void>
}

export type StoredFinding = Omit<FindingView, 'title' | 'bank'> & { kind: FindingKind }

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

export interface RunRecord {
  runId: number
  comparedTo: number | null
  fileIds: number[]
}

export interface RunComparison {
  runId: number
  changes: ExplainedChange[]
}

export interface StoredChange {
  key: string
  change: ChangeKind
  store: string
  label: string
  beforeKind: FindingKind | null
  beforeLevel: Level | null
  beforeCents: number | null
  afterKind: FindingKind | null
  afterLevel: Level | null
  afterCents: number | null
  afterLabel: string | null
  detail: string | null
  nextStep: string | null
  fileIds: number[]
}

export interface RunStore {
  publish: (
    reconciliation: Reconciliation,
    inputs: { files: LoadedFile[]; setup: Setup; comparison: RunComparison | null },
  ) => Promise<void>
  summary: () => Promise<StoredSummary | null>
  findings: (runId: number) => Promise<StoredFinding[]>
  deposits: (runId: number) => Promise<StoredDeposit[]>
  balances: (runId: number) => Promise<StoredBalance[]>
  stores: (runId: number) => Promise<StoreView[]>
  dataFrom: (runId: number) => Promise<string | null>
  history: () => Promise<RunRecord[]>
  changes: (runId: number) => Promise<StoredChange[]>
}
