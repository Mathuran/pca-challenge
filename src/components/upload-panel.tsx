import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import type { UploadOutcome } from '#/lib/shared/overview'

const OUTCOME_TEXT: Record<UploadOutcome['outcome'], string> = {
  loaded: 'Loaded',
  'already loaded': 'Already loaded, nothing changed',
  held: 'On hold until you decide below',
  refused: 'Not loaded',
}

interface UploadPanelProps {
  onUpload: (form: FormData) => Promise<UploadOutcome[]>
}

export function UploadPanel({ onUpload }: UploadPanelProps) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [outcomes, setOutcomes] = useState<UploadOutcome[]>([])

  async function submit(form: HTMLFormElement) {
    setPending(true)
    setError('')
    try {
      setOutcomes(await onUpload(new FormData(form)))
      form.reset()
    } catch {
      setError('The files could not be checked, so nothing on this page changed. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <Card>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit(event.currentTarget)
        }}
      >
        <label className="block font-semibold" htmlFor="files">
          Weekly files
        </label>
        <input
          className="mt-2 block w-full text-sm file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-lg file:border file:border-solid file:border-control file:bg-surface file:px-4 file:font-semibold file:text-ink"
          id="files"
          name="files"
          type="file"
          accept=".csv,text/csv"
          multiple
          required
        />
        <div className="mt-4">
          <Button variant="primary" type="submit" disabled={pending}>
            {pending ? 'Checking files' : 'Load files'}
          </Button>
        </div>
        <p role="alert" className="text-sm text-action">
          {error}
        </p>
        <ul className="mt-3 space-y-2 text-sm" aria-live="polite">
          {outcomes.map(({ name, outcome, messages }) => (
            <li key={name}>
              <strong>{name}</strong>: {OUTCOME_TEXT[outcome]}
              {messages.slice(0, 5).map((message) => (
                <span key={message} className="block text-action">
                  {message}
                </span>
              ))}
              {messages.length > 5 ? (
                <span className="block text-action">and {messages.length - 5} more</span>
              ) : null}
            </li>
          ))}
        </ul>
      </form>
    </Card>
  )
}
