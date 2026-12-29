import { describe, expect, it } from 'vitest'

import { ENGINE_VERSION } from '#/lib/recon/reconcile'
import { sampleSetup } from '#/lib/recon/testing/sample-weeks'

import { createDepositService } from './deposit-service'
import type { RunStore, StoredBalance, StoredDeposit } from './ports'
import { createMemoryStores } from './testing/memory-stores'

const line = { account: 'x4401', postedDate: '2026-11-13', cents: 100, heldBy: null }

const deposit = (changes: Partial<StoredDeposit>): StoredDeposit => ({
  id: 'batch|B-20261112-A1',
  store: 'A1',
  days: ['2026-11-12'],
  due: '2026-11-13',
  state: 'received',
  expected: 100,
  received: 100,
  lines: [line],
  ...changes,
})

const balance = (changes: Partial<StoredBalance>): StoredBalance => ({
  holder: 'B1',
  owed: 'A1',
  cents: 100,
  sourceKind: 'txn',
  sourceId: 'T-1',
  receipt: 'A-1',
  basis: 'reference',
  charge: 103,
  postedDate: null,
  account: null,
  ...changes,
})

function serviceWith(changes: Partial<RunStore>, engineVersion = ENGINE_VERSION) {
  const { runStore } = createMemoryStores(sampleSetup).stores
  const summary = {
    runId: 1,
    at: '',
    checked: 0,
    correct: 0,
    through: null,
    bankThrough: null,
    engineVersion,
  }
  return createDepositService({
    runStore: { ...runStore, summary: () => Promise.resolve(summary), ...changes },
  })
}

describe('deposit service', () => {
  it('names the status of each deposit and counts the batches', async () => {
    const service = serviceWith({
      deposits: () =>
        Promise.resolve([
          deposit({ days: ['2026-11-10', '2026-11-11'] }),
          deposit({ lines: [{ ...line, postedDate: '2026-11-18' }] }),
          deposit({ lines: [{ ...line, heldBy: 'C1' }] }),
          deposit({ state: 'different', received: 50 }),
          deposit({ state: 'missing', received: 0, lines: [] }),
          deposit({ state: 'not_due', received: 0, lines: [] }),
          deposit({ state: 'no_file', received: 0, lines: [] }),
        ]),
    })
    const { deposits, batchesCorrect, batchesDue } = await service.read()
    expect(deposits.map(({ status }) => status)).toEqual([
      'received',
      'late',
      'wrong_account',
      'different',
      'missing',
      'not_due',
      'no_file',
    ])
    expect([batchesCorrect, batchesDue]).toEqual([3, 6])
  })

  it('says why one store owes another, and when that is a guess', async () => {
    const service = serviceWith({
      balances: () =>
        Promise.resolve([
          balance({}),
          balance({ charge: -103, basis: 'inferred' }),
          balance({ sourceKind: 'bank_line', receipt: null, postedDate: '2026-11-13' }),
        ]),
    })
    const { balances } = await service.read()
    expect(balances.map(({ cause, inferred }) => [cause, inferred])).toEqual([
      ['A-1 was charged through B1 (T-1)', false],
      ['A-1 was refunded through A1 (T-1)', true],
      ["A deposit for A1 landed in B1's account on Nov 13", false],
    ])
  })

  it('says when results came from an older version', async () => {
    const [current, old] = await Promise.all([serviceWith({}).read(), serviceWith({}, '1').read()])
    expect([current.summary?.outdated, old.summary?.outdated]).toEqual([false, true])
  })
})
