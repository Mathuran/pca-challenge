import { useState } from 'react'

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
    <form
      className="rounded-lg border border-rule p-4"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(event.currentTarget)
      }}
    >
      <label className="block font-semibold" htmlFor="files">
        Weekly files
      </label>
      <input
        className="mt-2 block w-full text-sm file:mr-3 file:cursor-pointer file:rounded file:border file:border-solid file:border-binder file:bg-white file:px-3 file:py-1.5 file:text-binder"
        id="files"
        name="files"
        type="file"
        accept=".csv,text/csv"
        multiple
        required
      />
      <button
        className="mt-4 rounded bg-binder px-4 py-2 font-semibold text-white disabled:opacity-60"
        type="submit"
        disabled={pending}
      >
        {pending ? 'Checking files' : 'Load files'}
      </button>
      <p role="alert" className="text-sm text-short">
        {error}
      </p>
      <ul className="mt-3 space-y-2 text-sm" aria-live="polite">
        {outcomes.map(({ name, outcome, messages }) => (
          <li key={name}>
            <strong>{name}</strong>: {OUTCOME_TEXT[outcome]}
            {messages.slice(0, 5).map((message) => (
              <span key={message} className="block text-short">
                {message}
              </span>
            ))}
            {messages.length > 5 ? (
              <span className="block text-short">and {messages.length - 5} more</span>
            ) : null}
          </li>
        ))}
      </ul>
    </form>
  )
}
