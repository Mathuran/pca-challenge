import { useState } from 'react'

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
      <button
        className="rounded bg-binder px-3 py-1 text-white disabled:opacity-60"
        type="button"
        disabled={pending}
        onClick={() => {
          void choose('use')
        }}
      >
        Use this file instead
      </button>
      <button
        className="rounded border border-binder px-3 py-1 text-binder disabled:opacity-60"
        type="button"
        disabled={pending}
        onClick={() => {
          void choose('discard')
        }}
      >
        Discard this file
      </button>
      <span role="alert" className="text-short">
        {error}
      </span>
    </div>
  )
}

export function FileList({ files, onResolve }: { files: FileRecord[]; onResolve: Resolve }) {
  return (
    <section className="mt-14">
      <h2 className="text-2xl font-semibold">Files</h2>
      <ul className="mt-3 text-sm">
        {files.map(({ id, name, dataFrom, dataThrough, rowCount, status, reason }) => (
          <li key={id} className="border-t border-rule py-2">
            <div className="flex flex-wrap justify-between gap-x-6">
              <span>
                <strong>{name}</strong>, {formatDay(dataFrom)} to {formatDay(dataThrough)}
              </span>
              <span>
                {rowCount} rows. {STATUS_TEXT[status]}
              </span>
            </div>
            {status === 'active' ? null : <p className="mt-1 text-short">{reason}</p>}
            {status === 'held' ? <HeldFileActions fileId={id} onResolve={onResolve} /> : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
