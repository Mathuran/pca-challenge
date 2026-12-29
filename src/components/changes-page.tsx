import { useState } from 'react'

import { ChangeList } from '#/components/change-list'
import { Page } from '#/components/page'
import type { ChangeKind, ChangesOverview, LoadView } from '#/lib/shared/changes'
import { formatDay } from '#/lib/shared/dates'

interface ChangesPageProps {
  overview: ChangesOverview
  onSelect: (runId: number) => void
}

interface StoreSelectProps {
  stores: string[]
  value: string
  onChange: (store: string) => void
}

const SECTIONS: { kind: ChangeKind; title: string; empty: string }[] = [
  { kind: 'opened', title: 'New problems', empty: 'No new problems.' },
  { kind: 'changed', title: 'Still open, but changed', empty: 'No open problem changed.' },
  { kind: 'cleared', title: 'Cleared', empty: 'Nothing cleared.' },
  { kind: 'arrived', title: 'Arrived as expected', empty: 'Nothing was waiting to arrive.' },
]

const MESSAGES: Record<Exclude<ChangesOverview['state'], 'compared'>, string> = {
  nothing_loaded: 'Go to Card sales and load the files for a week.',
  first_load: 'This was the first load, so there is nothing to compare it with.',
  not_recorded: 'An older version of the app made these results and did not record changes.',
}

const describeLoad = ({ from, through, files }: LoadView) =>
  `${formatDay(from)} to ${formatDay(through)}, ${files.length} ${files.length === 1 ? 'file' : 'files'}`

function headline({ state, changes }: ChangesOverview): string {
  if (state !== 'compared') {
    return 'What changed'
  }
  const count = (kind: ChangeKind) => changes.filter(({ change }) => change === kind).length
  return `${count('opened')} new, ${count('changed')} changed, ${count('cleared')} cleared`
}

function LoadPicker({ overview, onSelect }: Pick<ChangesPageProps, 'overview' | 'onSelect'>) {
  return (
    <label className="flex flex-wrap items-center gap-3 text-sm">
      Load
      <select
        className="min-h-11 rounded-lg border border-control bg-surface px-3"
        value={overview.selected?.runId}
        onChange={(event) => {
          onSelect(Number(event.target.value))
        }}
      >
        {overview.loads.map((load) => (
          <option key={load.runId} value={load.runId}>
            {describeLoad(load)}
          </option>
        ))}
      </select>
    </label>
  )
}

function StoreSelect({ stores, value, onChange }: StoreSelectProps) {
  return (
    <label className="flex items-center gap-3 text-sm">
      Store
      <select
        className="min-h-11 rounded-lg border border-control bg-surface px-3"
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
        }}
      >
        <option value="">All stores</option>
        {[...new Set(stores)].toSorted().map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </select>
    </label>
  )
}

export function ChangesPage({ overview, onSelect }: ChangesPageProps) {
  const [store, setStore] = useState('')
  const { state, changes, loads, selected } = overview
  const shown = changes.filter((change) => store === '' || change.store === store)

  return (
    <Page
      title={headline(overview)}
      intro={
        state === 'compared'
          ? 'Problems after this load, compared with the files loaded before it.'
          : MESSAGES[state]
      }
    >
      {loads.length > 0 ? <LoadPicker overview={overview} onSelect={onSelect} /> : null}
      {selected && selected.removedFiles.length > 0 ? (
        <p className="text-muted">No longer used: {selected.removedFiles.join(' and ')}.</p>
      ) : null}
      {state === 'compared' ? (
        <>
          <StoreSelect
            stores={changes.map((change) => change.store)}
            value={store}
            onChange={setStore}
          />
          {SECTIONS.map(({ kind, title, empty }) => (
            <ChangeList
              key={kind}
              title={title}
              empty={empty}
              changes={shown.filter(({ change }) => change === kind)}
            />
          ))}
        </>
      ) : null}
    </Page>
  )
}
