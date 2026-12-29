import type { Level } from './overview'

export type ChangeKind = 'opened' | 'changed' | 'cleared' | 'arrived'

interface Outcome {
  title: string
  level: Level
  cents: number
}

export interface ChangeView {
  key: string
  change: ChangeKind
  store: string
  label: string
  before: Outcome | null
  after: (Outcome & { label: string; detail: string; nextStep: string }) | null
  files: string[]
}

export interface LoadView {
  runId: number
  files: string[]
  removedFiles: string[]
  from: string
  through: string
}

export interface ChangesOverview {
  outdated: boolean
  loads: LoadView[]
  selected: LoadView | null
  state: 'nothing_loaded' | 'first_load' | 'not_recorded' | 'compared'
  changes: ChangeView[]
}
