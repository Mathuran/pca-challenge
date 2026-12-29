import { describe, expect, it } from 'vitest'

import { parseCents } from '#/lib/shared/money'

import { findConflicts } from './conflicts'
import { readFile } from './read-file'
import { sampleSetup, sampleWeek } from './testing/sample-weeks'
import type { Edit } from './testing/sample-weeks'
import { localToUtc } from './time'

const HEADER = 'receipt_id,store_code,posted_at,customer_ref,tender,card_last4,amount,source_doc'

const read = (name: string, ...lines: string[]) =>
  readFile({ name, text: lines.join('\n') }, sampleSetup)

function conflictsAfter(edit: Edit) {
  const changed = sampleWeek(1, edit).map((file) => Object.assign(file, { id: file.id + 900 }))
  return changed.flatMap((file) => findConflicts(file, sampleWeek(1)))
}

const addBankLine: Edit = (text, name) =>
  name === 'bank_activity.csv' ? `${text}2026-11-16,x4401,LATE FEE,-5.00\n` : text

describe('amounts and times', () => {
  it('reads every amount format in the files', () => {
    expect(['$1,435.32', '-$45.00', '(96.15)', '775.63'].map((text) => parseCents(text))).toEqual([
      143532, -4500, -9615, 77563,
    ])
    expect(['', '12', '(5.00', '1.234'].map((text) => parseCents(text))).toEqual([
      null,
      null,
      null,
      null,
    ])
  })

  it('uses each store clock, across daylight saving', () => {
    expect(localToUtc('2026-11-09T08:04:00', 'America/Denver')).toBe('2026-11-09T15:04:00Z')
    expect(localToUtc('2026-07-01T08:00:00', 'America/Chicago')).toBe('2026-07-01T13:00:00Z')
  })
})

describe('refused files', () => {
  it('lists every bad line', () => {
    const result = read(
      'cashiering_A1.csv',
      HEADER,
      'A-1,A1,2026-11-09 07:31:55,CUST-1,CARD,3261,12,RO-1',
      'A-2,B1,2026-11-09 07:31:55,CUST-1,CARD,3261,$1.00,RO-1',
      'A-3,A1,yesterday,CUST-1,CARD,3261,$1.00,RO-1',
    )
    expect(result).toHaveProperty('problems', [
      expect.stringContaining('Line 2: amount "12" is not an amount'),
      expect.stringContaining('Line 3: store B1'),
      expect.stringContaining('Line 4: postedLocal'),
      expect.stringContaining('Line 4: postedUtc'),
    ])
  })

  it('refuses a receipt split over two different lines', () => {
    const result = read(
      'cashiering_A1.csv',
      HEADER,
      'A-1,A1,2026-11-09 07:31:55,CUST-1,CARD,3261,$1.00,RO-1',
      'A-1,A1,2026-11-09 07:31:55,CUST-1,CASH,,$2.00,RO-1',
    )
    expect(result.kind).toBe('refused')
  })

  it.each([
    ['notes.csv', 'a,b\n1,2'],
    ['cashiering.csv', HEADER],
    ['bank_activity.csv', 'posted_date,account,description,amount'],
  ])('refuses %s', (name, text) => {
    expect(read(name, text).kind).toBe('refused')
  })
})

describe('files that disagree', () => {
  it('accepts the real weeks and exact copies', () => {
    expect(sampleWeek(2).flatMap((file) => findConflicts(file, sampleWeek(1)))).toEqual([])
    expect(conflictsAfter((text) => text)).toEqual([])
  })

  it.each([
    ['a changed receipt', '$57.54', '$58.54'],
    ['a changed charge', '57.54,1.97,55.57', '58.54,1.97,56.57'],
    ['a changed reference', '55.57,A-1001', '55.57,A-1002'],
    ['a corrected bank line', 'MID-A1,3808.41', 'MID-A1,3808.42'],
  ])('holds %s', (_name, from, to) => {
    expect(conflictsAfter((text) => text.replace(from, to))).toHaveLength(1)
  })

  it('accepts a reference filled in later and extra bank lines', () => {
    expect(conflictsAfter((text) => text.replace('1.44,37.95,', '1.44,37.95,A-1002'))).toEqual([])
    expect(conflictsAfter(addBankLine)).toEqual([])
  })
})
