import { useState } from 'react'

export function OutdatedNotice({ onRecalculate }: { onRecalculate: () => Promise<void> }) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function recalculate() {
    setPending(true)
    setError('')
    try {
      await onRecalculate()
    } catch {
      setError('The results could not be recalculated, so nothing changed. Try again.')
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="mt-8 rounded-lg border border-binder p-4">
      <p>
        These results were made before the app&apos;s rules last changed. Recalculate them from the
        files already loaded.
      </p>
      <button
        className="mt-3 rounded bg-binder px-4 py-2 font-semibold text-white disabled:opacity-60"
        type="button"
        disabled={pending}
        onClick={() => {
          void recalculate()
        }}
      >
        {pending ? 'Recalculating' : 'Recalculate'}
      </button>
      <p role="alert" className="text-sm text-short">
        {error}
      </p>
    </div>
  )
}
