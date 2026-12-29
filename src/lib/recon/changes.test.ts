import { describe, expect, it } from 'vitest'

import { explainChanges } from './changes'
import type { LoadedFile } from './facts'
import { buildLedger } from './ledger'
import { reconcile } from './reconcile'
import { sampleSetup, sampleWeek } from './testing/sample-weeks'

const explain = (baseline: LoadedFile[], current: LoadedFile[]) =>
  explainChanges({
    baseline,
    current,
    setup: sampleSetup,
    result: reconcile(buildLedger(current, sampleSetup)),
  })

const both = [...sampleWeek(1), ...sampleWeek(2)]
const week2 = explain(sampleWeek(1), both)
const nameOf = (id: number) => both.find((file) => file.id === id)?.name.replace('.csv', '')

const rows = (kind: string) =>
  week2
    .filter(({ change }) => change === kind)
    .map(({ before, after, fileIds }) =>
      [
        (after ?? before)?.label,
        before?.kind ?? 'new',
        after?.kind ?? 'gone',
        fileIds.map((id) => nameOf(id)).join(' + '),
      ].join(' | '),
    )
    .toSorted()

describe('what week 2 changed', () => {
  it('lists what cleared, what it became and the file behind it', () => {
    expect(rows('cleared')).toMatchInlineSnapshot(`
      [
        "A-1043 | charged_twice | charged_twice_refunded | processor_settlements",
        "A1 batch 2026-11-12 | deposit_missing | deposit_late | bank_activity",
        "C-3016 | no_charge_found | settled_late | processor_settlements",
        "T-70005 | chargeback_open | chargeback_won | bank_activity",
      ]
    `)
  })

  it('lists problems that changed', () => {
    expect(rows('changed')).toMatchInlineSnapshot(`
      [
        "56 credit sales | surcharge | surcharge | cashiering_C1 + processor_settlements",
        "A-1023, A-1083 | no_charge_found | sale_reversed | cashiering_A1",
        "A-1068 | underpaid | receipt_changed | cashiering_A1",
        "B-2049 | no_refund_found | inferred_match | processor_settlements",
      ]
    `)
  })

  it('lists problems that opened', () => {
    expect(rows('opened')).toMatchInlineSnapshot(`
      [
        "A-1114 | new | no_charge_found | cashiering_A1 + processor_settlements",
        "A1 batch 2026-11-17 | new | deposit_missing | bank_activity + processor_settlements",
        "B-2118 | new | charged_twice | cashiering_B1 + processor_settlements",
        "C-3091 | new | underpaid | cashiering_C1 + processor_settlements",
        "C1 batch 2026-11-19 | new | deposit_different | bank_activity + processor_settlements",
        "T-70285 | new | no_receipt | processor_settlements",
      ]
    `)
  })

  it('lists what was not due and has arrived', () => {
    expect(rows('arrived')).toMatchInlineSnapshot(`
      [
        "A1 2026-11-14 | cash_not_due | gone | bank_activity",
        "A1 batch 2026-11-14 | deposit_not_due | gone | bank_activity",
        "B-2080 | not_settled_yet | gone | processor_settlements",
        "B1 2026-11-14 | cash_not_due | gone | bank_activity",
        "B1 batch 2026-11-14 | deposit_not_due | gone | bank_activity",
        "C1 2026-11-14 | cash_not_due | gone | bank_activity",
        "C1 batch 2026-11-14 | deposit_not_due | gone | bank_activity",
      ]
    `)
  })

  it('finds the file behind every change', () => {
    expect(week2.filter(({ fileIds }) => fileIds.length === 0)).toEqual([])
  })

  it('accounts for every open problem before and after', () => {
    const problems = (files: LoadedFile[]) => {
      const { findings, bank } = reconcile(buildLedger(files, sampleSetup))
      return [...findings, ...bank.findings].filter(({ level }) =>
        ['action', 'check'].includes(level),
      ).length
    }
    const opened = rows('opened').length
    const cleared = rows('cleared').length
    expect(problems(sampleWeek(1)) + opened - cleared).toBe(problems(both))
  })
})

describe('loads that change nothing', () => {
  it('reports no changes for the same files', () => {
    expect(explain(both, both)).toEqual([])
  })

  it('gives the reverse when a week is taken away', () => {
    const reversed = explain(both, sampleWeek(1))
    const cleared = reversed.filter(({ change }) => change === 'cleared').length
    expect(cleared).toBe(rows('opened').length)
  })
})
