import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import type { LoadedFile } from '../facts'
import { readFile } from '../read-file'
import type { Setup } from '../setup'

const ROOT = path.resolve(import.meta.dirname, '../../../../build-excercise')
const STORES = ['A1', 'B1', 'C1']

export const sampleSetup: Setup = {
  stores: STORES.map((id) => ({
    id,
    city: id,
    timeZone: id === 'C1' ? 'America/Denver' : 'America/Chicago',
  })),
  merchants: STORES.map((store, index) => ({
    ruleId: index,
    validFrom: '2026-01-01',
    merchantId: `MID-${store}`,
    store,
  })),
  settlement: STORES.map((store, index) => ({
    ruleId: index,
    validFrom: '2026-01-01',
    store,
    closesMinute: 1200,
    postingDays: 1,
  })),
  accounts: STORES.map((store, index) => ({
    ruleId: index,
    validFrom: '2026-01-01',
    account: `x440${index + 1}`,
    store,
  })),
  fees: STORES.map((store, index) => ({
    ruleId: index,
    validFrom: '2026-01-01',
    merchantId: `MID-${store}`,
    basisPoints: 290,
    fixedCents: 30,
  })),
  surcharges: [
    {
      ruleId: 1,
      validFrom: '2026-11-12',
      store: 'C1',
      cardKind: 'CREDIT',
      basisPoints: 300,
      confirmedBy: null,
    },
  ],
}

export type Edit = (text: string, name: string) => string

export function sampleWeek(week: 1 | 2, edit: Edit = (text) => text): LoadedFile[] {
  const folder = path.join(ROOT, `week${week}`)
  return readdirSync(folder)
    .toSorted()
    .map((name, index) => {
      const text = edit(readFileSync(path.join(folder, name), 'utf8'), name)
      const result = readFile({ name, text }, sampleSetup)
      if (result.kind === 'refused') {
        throw new Error(result.problems.join('\n'))
      }
      return Object.assign(result.file, { id: week * 100 + index })
    })
}

export function sampleUploads(week: 1 | 2, edit: Edit = (text) => text): File[] {
  const folder = path.join(ROOT, `week${week}`)
  return readdirSync(folder)
    .toSorted()
    .map((name) => new File([edit(readFileSync(path.join(folder, name), 'utf8'), name)], name))
}
