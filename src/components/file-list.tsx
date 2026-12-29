import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { SectionCard } from '#/components/ui/card'
import { formatDay } from '#/lib/shared/dates'
import type { FileRecord, HeldFileChoice } from '#/lib/shared/overview'

const STATUS_TEXT: Record<FileRecord['status'], string> = {
  active: 'In use',
  held: 'On hold',
  withdrawn: 'Not used',
}

type Resolve = (fileId: number, choice: HeldFileChoice) => Promise<void>

function HeldFileActions({ fileId, onResolve }: { fileId: number; onResolve: Resolve }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function choose(choice: HeldFileChoice) {
    setPending(true)
    setError('')
    try {
      await onResolve(fileId, choice)
    } catch {
      setError('Your choice was not saved. Reload the page and try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-3">
      <Button
        disabled={pending}
        onClick={() => {
          void choose('use')
        }}
      >
        Use this file instead
      </Button>
      <Button
        disabled={pending}
        onClick={() => {
          void choose('discard')
        }}
      >
        Discard this file
      </Button>
      <span role="alert" className="text-action">
        {error}
      </span>
    </div>
  )
}

export function FileList({ files, onResolve }: { files: FileRecord[]; onResolve: Resolve }) {
  return (
    <SectionCard title="Files">
      <ul className="text-sm">
        {files.map(({ id, name, dataFrom, dataThrough, rowCount, status, reason }) => (
          <li key={id} className="border-t border-divider py-2">
            <div className="flex flex-wrap justify-between gap-x-6">
              <span>
                <strong>{name}</strong>, {formatDay(dataFrom)} to {formatDay(dataThrough)}
              </span>
              <span>
                {rowCount} rows. {STATUS_TEXT[status]}
              </span>
            </div>
            {status === 'active' ? null : <p className="mt-1 text-action">{reason}</p>}
            {status === 'held' ? <HeldFileActions fileId={id} onResolve={onResolve} /> : null}
          </li>
        ))}
      </ul>
    </SectionCard>
  )
}
