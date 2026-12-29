import type { Header, Report } from '#/lib/shared/report'

import { toBalanceView, toDepositView } from './deposit-views'
import { loadsOf } from './load-history'
import type { FileStore, RunStore, StoredChange } from './ports'
import { toFindingView, toSummary } from './views'

interface Stores {
  fileStore: FileStore
  runStore: RunStore
}

async function lastChanges(runStore: RunStore): Promise<StoredChange[] | null> {
  const latest = loadsOf(await runStore.history()).at(-1)
  return latest?.previous && latest.run.comparedTo !== null
    ? runStore.changes(latest.run.runId)
    : null
}

function countsOf(changes: StoredChange[]) {
  const count = (kind: StoredChange['change']) =>
    changes.filter(({ change }) => change === kind).length
  return { opened: count('opened'), changed: count('changed'), cleared: count('cleared') }
}

const EMPTY = {
  summary: null,
  from: null,
  stores: [],
  findings: [],
  deposits: [],
  balances: [],
  newKeys: [],
  lastLoad: null,
}

export function createReportService({ fileStore, runStore }: Stores) {
  return {
    async header(): Promise<Header> {
      const summary = await runStore.summary()
      if (!summary) {
        return { from: null, through: null, bankThrough: null, outdated: false, firstStore: null }
      }
      const [from, stores] = await Promise.all([
        runStore.dataFrom(summary.runId),
        runStore.stores(summary.runId),
      ])
      const { through, bankThrough } = summary
      return {
        from,
        through,
        bankThrough,
        outdated: toSummary(summary).outdated,
        firstStore: stores[0]?.id ?? null,
      }
    },

    async read(): Promise<Report> {
      const [summary, files] = await Promise.all([runStore.summary(), fileStore.list()])
      if (!summary) {
        return { ...EMPTY, files }
      }
      const { runId } = summary
      const [from, stores, findings, deposits, balances, changes] = await Promise.all([
        runStore.dataFrom(runId),
        runStore.stores(runId),
        runStore.findings(runId),
        runStore.deposits(runId),
        runStore.balances(runId),
        lastChanges(runStore),
      ])
      return {
        summary: toSummary(summary),
        from,
        stores,
        files,
        findings: findings.map((finding) => toFindingView(finding)),
        deposits: deposits.map((deposit) => toDepositView(deposit)),
        balances: balances.map((balance) => toBalanceView(balance)),
        newKeys: (changes ?? []).flatMap(({ key, change }) => (change === 'opened' ? [key] : [])),
        lastLoad: changes ? countsOf(changes) : null,
      }
    },
  }
}
