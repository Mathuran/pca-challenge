// @vitest-environment jsdom
import { RouterContextProvider, createRootRoute, createRouter } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { ActionsPage } from '#/components/actions-page'
import { OverviewPage } from '#/components/overview-page'
import type { FindingView } from '#/lib/shared/overview'
import type { Report } from '#/lib/shared/report'

afterEach(cleanup)

const finding = (store: string, label: string, bank: boolean): FindingView => ({
  key: label,
  bank,
  title: 'No charge found',
  level: 'action',
  store,
  day: '2026-11-10',
  cents: -31_825,
  label,
  detail: 'Rung up 2026-11-10.',
  nextStep: 'Call the customer.',
  evidence: [],
})

const report: Report = {
  summary: {
    runId: 1,
    at: '',
    checked: 3,
    correct: 2,
    through: '2026-11-14',
    bankThrough: '2026-11-16',
    outdated: false,
  },
  from: '2026-11-09',
  stores: [{ id: 'A1', city: 'Dallas', account: 'x4401', sales: 10_000, checked: 3, correct: 2 }],
  files: [],
  findings: [finding('A1', 'A-1023', false), finding('C1', 'C1 batch 2026-11-17', true)],
  deposits: [],
  balances: [],
  newKeys: [],
  lastLoad: null,
}

const show = (page: ReactNode) =>
  render(
    <RouterContextProvider router={createRouter({ routeTree: createRootRoute() })}>
      {page}
    </RouterContextProvider>,
  )

describe('OverviewPage', () => {
  it('asks for files before anything is loaded', () => {
    show(<OverviewPage report={{ ...report, summary: null }} />)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Load a week to check its card sales',
    )
  })

  it('keeps card problems and bank problems apart', () => {
    show(<OverviewPage report={report} />)
    expect(screen.queryByText('1 item to act on')).not.toBeNull()
    expect(screen.queryByText('1 deposit item to act on')).not.toBeNull()
    expect(screen.queryByText('Review 2 action items')).not.toBeNull()
  })
})

describe('ActionsPage', () => {
  it('names batches by day and filters by store', () => {
    show(<ActionsPage report={report} />)
    expect(screen.queryByText('Batch 11/17')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'A1' }))
    expect(screen.queryByText('Batch 11/17')).toBeNull()
    expect(screen.queryByText('A-1023')).not.toBeNull()
  })
})
