// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { DepositsPage } from '#/components/deposits-page'
import type { DepositView, DepositsOverview } from '#/lib/shared/deposits'
import type { Summary } from '#/lib/shared/overview'

afterEach(cleanup)

const deposit = (store: string, changes: Partial<DepositView>): DepositView => ({
  id: store,
  store,
  days: ['2026-11-12'],
  due: '2026-11-13',
  expected: 671_463,
  received: 671_463,
  status: 'received',
  lines: [{ account: 'x4401', postedDate: '2026-11-13', cents: 671_463, heldBy: null }],
  ...changes,
})

const summary: Summary = {
  runId: 1,
  at: '',
  checked: 0,
  correct: 0,
  through: '2026-11-14',
  bankThrough: '2026-11-16',
  outdated: false,
}

const overview: DepositsOverview = {
  summary,
  batchesDue: 2,
  batchesCorrect: 1,
  deposits: [
    deposit('A1', {}),
    deposit('B1', {
      status: 'wrong_account',
      lines: [{ account: 'x4403', postedDate: '2026-11-13', cents: 671_463, heldBy: 'C1' }],
    }),
  ],
  balances: [],
  findings: [],
}

function show(data: DepositsOverview, onRecalculate = () => Promise.resolve()) {
  render(<DepositsPage overview={data} onRecalculate={onRecalculate} />)
}

describe('DepositsPage', () => {
  it('says whether each batch reached the right account', () => {
    show(overview)
    expect(screen.queryByText('Right account, in full')).not.toBeNull()
    expect(screen.queryByText("Wrong account: C1's")).not.toBeNull()
    expect(screen.queryByText(/1 of 2 card batches due so far/u)).not.toBeNull()
  })

  it('filters by store', () => {
    show(overview)
    fireEvent.change(screen.getByLabelText('Store'), { target: { value: 'A1' } })
    expect(screen.queryByText("Wrong account: C1's")).toBeNull()
  })

  it('offers to recalculate old results and hides them', () => {
    const recalculate = vi.fn<() => Promise<void>>(() => Promise.resolve())
    show({ ...overview, summary: { ...summary, outdated: true } }, recalculate)
    fireEvent.click(screen.getByRole('button', { name: 'Recalculate' }))
    expect(recalculate).toHaveBeenCalledOnce()
    expect(screen.queryByText('Every card batch')).toBeNull()
  })
})
