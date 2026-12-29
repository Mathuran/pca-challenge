import { describe, expect, it } from 'vitest'

import { sampleSetup } from '#/lib/recon/testing/sample-weeks'
import type { FileRecord } from '#/lib/shared/overview'

import { createChangeService } from './change-service'
import type { RunRecord } from './ports'
import { createMemoryStores } from './testing/memory-stores'

const file = (id: number, from: string, through: string): FileRecord => ({
  id,
  name: `file${id}.csv`,
  kind: 'bank',
  store: null,
  dataFrom: from,
  dataThrough: through,
  rowCount: 1,
  loadedAt: '',
  status: 'active',
  reason: '',
})

const FILES = [file(1, '2026-11-09', '2026-11-14'), file(2, '2026-11-16', '2026-11-21')]

function read(history: RunRecord[], load: number | null = null) {
  const { fileStore, runStore } = createMemoryStores(sampleSetup).stores
  return createChangeService({
    fileStore: { ...fileStore, list: () => Promise.resolve(FILES) },
    runStore: { ...runStore, history: () => Promise.resolve(history) },
  }).read(load)
}

const first: RunRecord = { runId: 1, comparedTo: null, fileIds: [1] }
const second: RunRecord = { runId: 2, comparedTo: null, fileIds: [1, 2] }
const recalculated: RunRecord = { runId: 3, comparedTo: 1, fileIds: [2, 1] }

describe('change service', () => {
  it('has nothing to compare before the second load', async () => {
    const [none, one] = await Promise.all([read([]), read([first])])
    expect([none.state, one.state]).toEqual(['nothing_loaded', 'first_load'])
  })

  it('treats a recalculation as the same load', async () => {
    const { loads, state } = await read([first, second, recalculated])
    expect(loads.map(({ runId, files }) => [runId, files])).toEqual([
      [3, ['file2.csv, Nov 16 to Nov 21']],
      [1, ['file1.csv, Nov 9 to Nov 14']],
    ])
    expect(state).toBe('compared')
  })

  it('says when an older version did not record changes', async () => {
    const { state } = await read([first, second])
    expect(state).toBe('not_recorded')
  })

  it('opens the load that was asked for', async () => {
    const { selected } = await read([first, recalculated], 1)
    expect(selected?.runId).toBe(1)
  })
})
