import { describe, expect, it } from 'vitest'

import { FINDING_KINDS } from './finding-kinds'
import { buildLedger } from './ledger'
import { reconcile } from './reconcile'
import prototypeAnswers from './testing/prototype-answers.json'
import { sampleSetup, sampleWeek } from './testing/sample-weeks'
import type { Edit } from './testing/sample-weeks'

function answers(files: ReturnType<typeof sampleWeek>) {
  return reconcile(buildLedger(files, sampleSetup))
    .findings.map(({ level, kind, label, cents }) => [
      level,
      FINDING_KINDS[kind].title.toLowerCase(),
      label.split(', ').toSorted().join(', '),
      cents,
    ])
    .toSorted((a, b) => (a.join() < b.join() ? -1 : 1))
}

const sorted = (rows: (string | number)[][]) =>
  rows.toSorted((a, b) => (a.join() < b.join() ? -1 : 1))

const append =
  (target: string, line: string): Edit =>
  (text, name) =>
    name === target ? `${text.trimEnd()}\n${line}\n` : text

const replace =
  (target: string, [from, to]: [string, string]): Edit =>
  (text, name) =>
    name === target ? text.replace(from, to) : text

const week2 = (edit: Edit) => answers([...sampleWeek(1), ...sampleWeek(2, edit)])

const dropLastBatch: Edit = (text) =>
  text
    .split('\n')
    .filter((line) => !line.startsWith('B-20261121-A1'))
    .join('\n')

const refundNamingTheSale: Edit = (text, name) =>
  append(
    'processor_settlements.csv',
    'B-20261118-A1,T-80001,MID-A1,7114,2026-11-18T18:01:00Z,REFUND,-716.47,0.00,-716.47,A-1007',
  )(
    append(
      'cashiering_A1.csv',
      'A-1149,A1,2026-11-18 12:00:00,CUST-20920,CARD,7114,-$716.47,RO-5954',
    )(text, name),
    name,
  )

describe('the sample weeks', () => {
  it('gives the prototype answers for week 1', () => {
    expect(answers(sampleWeek(1))).toEqual(sorted(prototypeAnswers.week1))
  })

  it('gives the prototype answers with week 2 on top', () => {
    expect(answers([...sampleWeek(1), ...sampleWeek(2)])).toEqual(sorted(prototypeAnswers.both))
  })

  it('does not depend on load order or repeats', () => {
    const both = answers([...sampleWeek(1), ...sampleWeek(2)])
    const again = sampleWeek(1).map((file) => Object.assign(file, { id: file.id + 900 }))
    expect(answers([...sampleWeek(2), ...again, ...sampleWeek(1)])).toEqual(both)
  })

  it('gives every card receipt one result', () => {
    const ledger = buildLedger(sampleWeek(1), sampleSetup)
    const { results } = reconcile(ledger)
    expect(results).toHaveLength(203)
    expect(new Set(results.map(({ no }) => no)).size).toBe(203)
  })
})

describe('errors a later file could hold', () => {
  it('reports card money on a cash receipt', () => {
    const edit = replace('processor_settlements.csv', [
      '88.00,2.85,85.15,',
      '88.00,2.85,85.15,C-3011',
    ])
    expect(answers(sampleWeek(1, edit))).toContainEqual([
      'action',
      'card money on a cash receipt',
      'T-70162',
      8800,
    ])
  })

  it('reports a refund sent to another card', () => {
    const edit = replace('processor_settlements.csv', [
      'T-70095,MID-C1,1414',
      'T-70095,MID-C1,9999',
    ])
    expect(answers(sampleWeek(1, edit))).toContainEqual([
      'action',
      'refund went to another card',
      'C-3031',
      -9615,
    ])
  })

  it('reports a store batch missing from the file', () => {
    expect(week2(dropLastBatch).map(([, kind]) => kind)).toContain('batch missing from the file')
  })

  it('keeps a partial refund apart from an underpayment', () => {
    const edit = append(
      'processor_settlements.csv',
      'B-20261118-A1,T-80004,MID-A1,7114,2026-11-18T18:01:00Z,REFUND,-100.00,0.00,-100.00,A-1007',
    )
    expect(week2(edit).filter(([, , label]) => label === 'A-1007')).toEqual([
      ['check', 'refund with no receipt', 'A-1007', -10000],
    ])
  })

  it('moves a refund to its own receipt when it names the sale', () => {
    const labels = week2(refundNamingTheSale).map(([, , label]) => label)
    expect(labels).not.toContain('A-1007')
    expect(labels).not.toContain('A-1149')
  })

  it('reports a refund paid twice', () => {
    const edit = append(
      'processor_settlements.csv',
      'B-20261118-C1,T-80002,MID-C1,1414,2026-11-18T18:01:00Z,REFUND,-96.15,0.00,-96.15,C-3031',
    )
    expect(week2(edit)).toContainEqual(['action', 'refunded twice', 'C-3031', -9615])
  })
})
