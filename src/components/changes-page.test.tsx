// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ChangesPage } from '#/components/changes-page'
import type { ChangesOverview, LoadView } from '#/lib/shared/changes'

afterEach(cleanup)

const load = (runId: number, from: string, through: string): LoadView => ({
  runId,
  files: ['processor_settlements.csv'],
  removedFiles: [],
  from,
  through,
})

const second = load(2, '2026-11-14', '2026-11-23')

const overview: ChangesOverview = {
  outdated: false,
  loads: [second, load(1, '2026-11-09', '2026-11-16')],
  selected: second,
  state: 'compared',
  changes: [
    {
      key: 'C-3016',
      change: 'cleared',
      store: 'C1',
      label: 'C-3016',
      before: { title: 'No charge found', level: 'action', cents: -31_825 },
      after: {
        title: 'Settled late',
        level: 'closed',
        cents: 0,
        label: 'C-3016',
        detail: 'T-70241 settled 7 days after expected.',
        nextStep: 'Nothing to do.',
      },
      files: ['processor_settlements.csv, Nov 14 to Nov 21'],
    },
  ],
}

function show(data: ChangesOverview, onSelect = (_runId: number) => {}) {
  render(
    <ChangesPage
      overview={data}
      onSelect={onSelect}
      onRecalculate={() => Promise.resolve()}
    />,
  )
}

describe('ChangesPage', () => {
  it('says what a problem was, what it became and which file did it', () => {
    show(overview)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('0 new, 0 changed, 1 cleared')
    expect(screen.queryByText('Was: No charge found, $318.25. Now: Settled late.')).not.toBeNull()
    expect(screen.queryByText(/^Because of processor_settlements\.csv/u)).not.toBeNull()
  })

  it('opens another load', () => {
    const select = vi.fn<(runId: number) => void>()
    show(overview, select)
    fireEvent.change(screen.getByLabelText('Load'), { target: { value: '1' } })
    expect(select).toHaveBeenCalledWith(1)
  })

  it('explains the first load', () => {
    show({ ...overview, state: 'first_load', changes: [] })
    expect(screen.queryByText(/nothing to compare it with/u)).not.toBeNull()
  })
})
