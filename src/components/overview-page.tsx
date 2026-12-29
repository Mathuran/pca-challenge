import { useState } from 'react'

import { FileList } from '#/components/file-list'
import { FindingList } from '#/components/finding-list'
import { OutdatedNotice } from '#/components/outdated-notice'
import { StoreFilter } from '#/components/store-filter'
import { UploadPanel } from '#/components/upload-panel'
import { formatDay } from '#/lib/shared/dates'
import type { HeldFileChoice, Level, Overview, UploadOutcome } from '#/lib/shared/overview'

interface OverviewPageProps {
  overview: Overview
  onUpload: (form: FormData) => Promise<UploadOutcome[]>
  onRecalculate: () => Promise<void>
  onResolve: (fileId: number, choice: HeldFileChoice) => Promise<void>
}

const SECTIONS: { level: Level; title: string; empty: string }[] = [
  { level: 'action', title: 'Needs action', empty: 'Nothing needs action.' },
  { level: 'check', title: 'Confirm with the store', empty: 'Nothing to confirm.' },
  { level: 'waiting', title: 'Not due yet', empty: 'Nothing is waiting.' },
  { level: 'closed', title: 'Resolved or explained', empty: 'Nothing resolved yet.' },
]

function headline(overview: Overview): string {
  const count = overview.findings.filter(({ level }) => level === 'action').length
  if (!overview.summary) {
    return 'Load a week to check its card sales'
  }
  return count === 1 ? '1 card problem needs action' : `${count} card problems need action`
}

function introduction({ summary, depositProblems }: Overview): string {
  if (!summary) {
    return 'Choose the cashiering, processor and bank files for one week. You can add the next week on top at any time.'
  }
  const through = summary.through === null ? 'no date yet' : formatDay(summary.through)
  const checked = `${summary.correct} of ${summary.checked} card receipts were paid correctly. Processor files are loaded through ${through}.`
  if (depositProblems === 0) {
    return checked
  }
  return `${checked} ${depositProblems} deposit ${depositProblems === 1 ? 'problem also needs' : 'problems also need'} action.`
}

export function OverviewPage(props: OverviewPageProps) {
  const { overview, onUpload, onRecalculate, onResolve } = props
  const [store, setStore] = useState('')
  const { summary, files, findings } = overview
  const shown = findings.filter((finding) => store === '' || finding.store === store)

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-8">
      <header className="grid gap-8 md:grid-cols-[1fr_20rem]">
        <div>
          <h1 className="text-4xl leading-tight font-semibold text-balance">
            {headline(overview)}
          </h1>
          <p className="mt-3 max-w-prose text-lg text-pencil">{introduction(overview)}</p>
        </div>
        <UploadPanel onUpload={onUpload} />
      </header>
      {summary?.outdated === true ? <OutdatedNotice onRecalculate={onRecalculate} /> : null}

      {summary ? (
        <>
          <StoreFilter
            stores={findings.map((finding) => finding.store)}
            value={store}
            onChange={setStore}
          />
          {SECTIONS.map(({ level, title, empty }) => (
            <FindingList
              key={level}
              title={title}
              empty={empty}
              findings={shown.filter((finding) => finding.level === level)}
            />
          ))}
        </>
      ) : null}
      {files.length > 0 ? <FileList files={files} onResolve={onResolve} /> : null}
    </main>
  )
}
