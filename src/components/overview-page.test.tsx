// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { OverviewPage } from '#/components/overview-page'
import type { FindingView, Overview } from '#/lib/shared/overview'

afterEach(cleanup)

const finding = (store: string, label: string): FindingView => ({
  key: label,
  title: 'No charge found',
  level: 'action',
  store,
  day: '2026-11-10',
  cents: -31825,
  label,
  detail: 'Rung up 2026-11-10.',
  nextStep: 'Call the customer.',
  evidence: [],
})

const overview: Overview = {
  summary: {
    runId: 1,
    at: '',
    checked: 203,
    correct: 189,
    through: '2026-11-14',
    bankThrough: '2026-11-16',
    outdated: false,
  },
  files: [],
  findings: [finding('A1', 'A-1023'), finding('C1', 'C-3016')],
  depositProblems: 4,
}

function show(data: Overview) {
  render(
    <OverviewPage
      overview={data}
      onUpload={() => Promise.resolve([])}
      onRecalculate={() => Promise.resolve()}
      onResolve={() => Promise.resolve()}
    />,
  )
}

describe('OverviewPage', () => {
  it('asks for files before anything is loaded', () => {
    show({ summary: null, files: [], findings: [], depositProblems: 0 })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Load a week to check its card sales',
    )
  })

  it('counts the problems and shows what to do', () => {
    show(overview)
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      '2 card problems need action',
    )
    expect(screen.getAllByText('Call the customer.')).toHaveLength(2)
    expect(screen.getAllByText('$318.25')).toHaveLength(2)
  })

  it('filters by store', () => {
    show(overview)
    fireEvent.change(screen.getByLabelText('Store'), { target: { value: 'C1' } })
    expect(screen.queryByText(/A-1023/u)).toBeNull()
    expect(screen.queryByText(/C-3016/u)).not.toBeNull()
  })
})
