export type Level = 'action' | 'check' | 'waiting' | 'closed'
type FileKind = 'cashiering' | 'processor' | 'bank'
export type FileStatus = 'active' | 'held' | 'withdrawn'

export interface FileRecord {
  id: number
  name: string
  kind: FileKind
  store: string | null
  dataFrom: string
  dataThrough: string
  rowCount: number
  loadedAt: string
  status: FileStatus
  reason: string
}

export interface Evidence {
  key: string
  source: 'receipt' | 'processor' | 'batch' | 'bank'
  id: string
  place: string
  at: string
  last4: string | null
  cents: number
  fileName: string
  line: number
  lastLine: number
  raw: string
}

export interface FindingView {
  key: string
  title: string
  level: Level
  store: string
  day: string
  cents: number
  label: string
  detail: string
  nextStep: string
  evidence: Evidence[]
}

export interface Summary {
  runId: number
  at: string
  checked: number
  correct: number
  through: string | null
  bankThrough: string | null
  outdated: boolean
}

export interface Overview {
  summary: Summary | null
  files: FileRecord[]
  findings: FindingView[]
  depositProblems: number
}

export interface UploadOutcome {
  name: string
  outcome: 'loaded' | 'already loaded' | 'held' | 'refused'
  messages: string[]
}

export type HeldFileChoice = 'use' | 'discard'
