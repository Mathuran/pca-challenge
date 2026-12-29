import { useState } from 'react'

import { ItemsTable } from '#/components/items-table'
import { Page } from '#/components/page'
import { Button } from '#/components/ui/button'
import { SectionCard } from '#/components/ui/card'
import type { Level } from '#/lib/shared/overview'
import { plural } from '#/lib/shared/report'
import type { Report } from '#/lib/shared/report'

const LEVELS: { level: Level; name: string }[] = [
  { level: 'action', name: 'Action needed' },
  { level: 'check', name: 'To confirm' },
  { level: 'waiting', name: 'Not due yet' },
  { level: 'closed', name: 'Resolved' },
]

interface ToggleProps {
  pressed: boolean
  onPress: () => void
  children: string
}

function Toggle({ pressed, onPress, children }: ToggleProps) {
  return (
    <Button variant={pressed ? 'primary' : 'secondary'} aria-pressed={pressed} onClick={onPress}>
      {children}
    </Button>
  )
}

export function ActionsPage({ report }: { report: Report }) {
  const [level, setLevel] = useState<Level>('action')
  const [store, setStore] = useState('')
  const inStore = report.findings.filter((finding) => store === '' || finding.store === store)
  const shown = inStore.filter((finding) => finding.level === level)
  const sections = [
    { title: 'Bank', findings: shown.filter(({ bank }) => bank) },
    { title: 'Card sales', findings: shown.filter(({ bank }) => !bank) },
  ]
  return (
    <Page title="Action list" intro={`${plural(shown.length, 'item')}, largest first.`}>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <fieldset aria-label="Status" className="flex flex-wrap gap-2">
          {LEVELS.map((each) => (
            <Toggle
              key={each.level}
              pressed={level === each.level}
              onPress={() => {
                setLevel(each.level)
              }}
            >
              {`${each.name} ${inStore.filter((finding) => finding.level === each.level).length}`}
            </Toggle>
          ))}
        </fieldset>
        <fieldset aria-label="Store" className="flex flex-wrap gap-2">
          {['', ...report.stores.map(({ id }) => id)].map((id) => (
            <Toggle
              key={id}
              pressed={store === id}
              onPress={() => {
                setStore(id)
              }}
            >
              {id === '' ? 'All stores' : id}
            </Toggle>
          ))}
        </fieldset>
      </div>
      {sections.map(({ title, findings }) =>
        findings.length > 0 ? (
          <SectionCard key={title} title={title} aside={plural(findings.length, 'item')}>
            <ItemsTable label={title} findings={findings} newKeys={report.newKeys} />
          </SectionCard>
        ) : null,
      )}
      {shown.length === 0 ? <p className="text-muted">Nothing here.</p> : null}
    </Page>
  )
}
