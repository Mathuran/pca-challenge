import { useState } from 'react'

import { Button } from '#/components/ui/button'
import { Card } from '#/components/ui/card'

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
    <Card>
      <p>
        These results were made before the app&apos;s rules last changed. Recalculate them from the
        files already loaded.
      </p>
      <div className="mt-3">
        <Button
          variant="primary"
          disabled={pending}
          onClick={() => {
            void recalculate()
          }}
        >
          {pending ? 'Recalculating' : 'Recalculate'}
        </Button>
      </div>
      <p role="alert" className="text-sm text-action">
        {error}
      </p>
    </Card>
  )
}
