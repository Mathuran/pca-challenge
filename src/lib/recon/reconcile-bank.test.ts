import { describe, expect, it } from 'vitest'

import { expectedPosting } from './bank-calendar'
import { FINDING_KINDS } from './finding-kinds'
import { buildLedger } from './ledger'
import { reconcile } from './reconcile'
import prototypeAnswers from './testing/prototype-bank-answers.json'
import { sampleSetup, sampleWeek } from './testing/sample-weeks'
import type { Edit } from './testing/sample-weeks'

type Files = ReturnType<typeof sampleWeek>

const bankOf = (files: Files) => reconcile(buildLedger(files, sampleSetup)).bank

const answers = (files: Files) =>
  bankOf(files)
    .findings.map(({ level, kind, label, cents }) => [
      level,
      FINDING_KINDS[kind].title.toLowerCase(),
      label.split(', ').toSorted().join(', '),
      cents,
    ])
    .toSorted((a, b) => (a.join() < b.join() ? -1 : 1))

const sorted = (rows: (string | number)[][]) =>
  rows.toSorted((a, b) => (a.join() < b.join() ? -1 : 1))

const replace =
  (from: string, to: string): Edit =>
  (text, name) =>
    name === 'bank_activity.csv' ? text.replace(from, to) : text

const addLateFee: Edit = (text, name) =>
  name === 'bank_activity.csv' ? `${text}2026-11-16,x4401,LATE FEE,-5.00\n` : text

const isBank = ({ kind }: Files[number]) => kind === 'bank'

const withoutBankFile = (files: Files, lastId: number) =>
  files.filter(({ kind, id }) => kind !== 'bank' || id > lastId)

const both = (edit1?: Edit, edit2?: Edit) => [...sampleWeek(1, edit1), ...sampleWeek(2, edit2)]

describe('posting days', () => {
  it.each([
    ['2026-11-10', '2026-11-12'],
    ['2026-11-14', '2026-11-17'],
    ['2026-12-31', '2027-01-04'],
    ['2027-01-15', '2027-01-19'],
    ['2027-07-02', '2027-07-06'],
  ])('a batch of %s is due %s', (batch, due) => {
    expect(expectedPosting(batch, 1)).toBe(due)
  })
})

describe('bank deposits for the sample weeks', () => {
  it('gives the prototype answers for week 1', () => {
    expect(answers(sampleWeek(1))).toEqual(sorted(prototypeAnswers.week1))
  })

  it('gives the prototype answers with week 2 on top', () => {
    expect(answers(both())).toEqual(sorted(prototypeAnswers.both))
  })

  it('does not depend on load order or repeats', () => {
    const again = sampleWeek(1).map((file) => Object.assign(file, { id: file.id + 900 }))
    expect(answers([...sampleWeek(2), ...again, ...sampleWeek(1)])).toEqual(answers(both()))
  })

  it('uses every bank line once', () => {
    const keys = bankOf(both()).fundings.flatMap(({ lines }) => lines.map(({ key }) => key))
    expect([keys.length, new Set(keys).size]).toEqual([63, 63])
  })

  it('lists what stores owe each other, one row for each cause', () => {
    expect(bankOf(both()).balances).toEqual([
      { holder: 'B1', owed: 'A1', cents: 74290, sourceKind: 'txn', sourceId: 'T-70114' },
      { holder: 'A1', owed: 'C1', cents: 18000, sourceKind: 'txn', sourceId: 'T-70124' },
      expect.objectContaining({ holder: 'C1', owed: 'B1', cents: 671463 }),
    ])
  })
})

describe('bank errors a later file could hold', () => {
  it('reports a short deposit that covers two batches', () => {
    expect(answers(sampleWeek(1, replace('22038.45', '21988.45')))).toContainEqual([
      'action',
      'deposit does not equal batch',
      '2026-11-11, A1 batch 2026-11-10',
      -5000,
    ])
  })

  it('lists batches due the same day separately when none arrived', () => {
    const files = withoutBankFile(both(), 299).concat(sampleWeek(1).filter((file) => isBank(file)))
    const waiting = answers(files).filter(([, kind]) => kind === 'deposit not due yet')
    expect(waiting.map(([, , label]) => label)).toEqual(
      expect.arrayContaining(['A1 batch 2026-11-14', 'A1 batch 2026-11-16']),
    )
  })

  it('reports a chargeback returned to another store', () => {
    const edit = replace('x4402,CHARGEBACK REVERSAL', 'x4401,CHARGEBACK REVERSAL')
    expect(answers(both(undefined, edit))).toContainEqual([
      'action',
      'chargeback in the wrong account',
      'T-70005',
      -87520,
    ])
  })

  it('reports cash that does not tie and the deposit left over', () => {
    const kinds = answers(sampleWeek(1, replace('64.34', '60.34'))).map(([, kind]) => kind)
    expect(kinds).toContain('cash and checks do not tie')
    expect(kinds).toContain('counter deposit with no receipts')
  })

  it('reports a line it does not recognize', () => {
    expect(answers(sampleWeek(1, addLateFee))).toContainEqual([
      'check',
      'unrecognized bank line',
      'LATE FEE',
      -500,
    ])
  })

  it('does not call a deposit missing when no bank file covers its day', () => {
    const files = withoutBankFile(both(), 199)
    const kinds = answers(files).map(([, kind]) => kind)
    expect(kinds).toContain('no bank file for this day')
    expect(kinds.filter((kind) => kind === 'deposit missing')).toHaveLength(1)
  })

  it('waits when no bank file is loaded at all', () => {
    const levels = answers(withoutBankFile(sampleWeek(1), 199))
    expect(new Set(levels.map(([level]) => level))).toEqual(new Set(['waiting']))
  })
})
