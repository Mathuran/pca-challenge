import { describe, expect, it } from 'vitest'

import { sampleSetup, sampleUploads } from '#/lib/recon/testing/sample-weeks'
import type { Edit } from '#/lib/recon/testing/sample-weeks'

import { createImportService } from './import-service'
import { createMemoryStores } from './testing/memory-stores'

function start() {
  const memory = createMemoryStores(sampleSetup)
  return { ...memory, service: createImportService(memory.stores) }
}

const changeReceipt: Edit = (text) => text.replace('$57.54', '$58.54')
const breakLine: Edit = (text) => text.replace('$57.54', 'lots')
const cashieringA1 = (edit?: Edit) =>
  sampleUploads(1, edit).filter(({ name }) => name === 'cashiering_A1.csv')

describe('import service', () => {
  it('loads a week and publishes one run', async () => {
    const { service, runs } = start()
    const outcomes = await service.importFiles(sampleUploads(1))
    expect(new Set(outcomes.map(({ outcome }) => outcome))).toEqual(new Set(['loaded']))
    expect(runs.map(({ results }) => results.length)).toEqual([203])
  })

  it('changes nothing when the same files come again', async () => {
    const { service, runs, files } = start()
    await service.importFiles(sampleUploads(1))
    const outcomes = await service.importFiles(sampleUploads(1))
    expect(new Set(outcomes.map(({ outcome }) => outcome))).toEqual(new Set(['already loaded']))
    expect([runs.length, files.length]).toEqual([1, 5])
  })

  it('refuses a bad file and says which line', async () => {
    const { service, runs, files } = start()
    const outcomes = await service.importFiles(cashieringA1(breakLine))
    expect(outcomes).toEqual([
      {
        name: 'cashiering_A1.csv',
        outcome: 'refused',
        messages: ['Line 2: amount "lots" is not an amount'],
      },
    ])
    expect([runs.length, files.length]).toEqual([0, 0])
  })

  it.each([
    ['use', ['withdrawn', 'active']],
    ['discard', ['active', 'withdrawn']],
  ] satisfies ['use' | 'discard', string[]][])(
    'holds a file that disagrees until the operator picks %s',
    async (choice, statuses) => {
      const { service, files } = start()
      await service.importFiles(cashieringA1())
      const [outcome] = await service.importFiles(cashieringA1(changeReceipt))
      expect(outcome?.outcome).toBe('held')
      await service.resolveHeldFile(2, choice)
      expect(files.map(({ status }) => status)).toEqual(statuses)
    },
  )

  it('compares each load with the files before it', async () => {
    const { service, comparisons } = start()
    await service.importFiles(sampleUploads(1))
    await service.importFiles(sampleUploads(2))
    expect(comparisons.map((comparison) => comparison?.runId)).toEqual([undefined, 1])
    expect(comparisons.at(-1)?.changes.length).toBeGreaterThan(0)
  })

  it('gives the same changes when results are recalculated', async () => {
    const { service, comparisons } = start()
    await service.importFiles(sampleUploads(1))
    await service.importFiles(sampleUploads(2))
    await service.recalculate()
    expect(comparisons[2]).toEqual(comparisons[1])
  })
})
