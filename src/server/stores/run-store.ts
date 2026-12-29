import { env } from 'cloudflare:workers'
import { z } from 'zod'

import { ENGINE_VERSION } from '#/lib/recon/reconcile'
import type { BankReconciliation } from '#/lib/recon/reconcile-bank'
import type { RunStore } from '#/server/services/ports'

import { insertChanges, readChanges, readHistory } from './change-rows'
import { insertJson, readAll } from './d1'
import { readBalances, readDeposits } from './deposit-rows'
import { readFindings } from './finding-rows'
import { readDataFrom, readStores } from './store-rows'

const summarySchema = z.object({
  runId: z.int(),
  at: z.string(),
  checked: z.int(),
  correct: z.int(),
  through: z.string().nullable(),
  bankThrough: z.string().nullable(),
  engineVersion: z.string(),
})

async function readSummary() {
  const row = await env.DB.prepare(
    `SELECT p.run_id AS runId, p.at,
            (SELECT COUNT(*) FROM receipt_result r WHERE r.run_id = p.run_id) AS checked,
            (SELECT COUNT(*) FROM receipt_result r
             WHERE r.run_id = p.run_id AND r.state = 'settled' AND NOT EXISTS (
               SELECT 1 FROM finding_subject s JOIN finding f USING (run_id, finding_key)
               WHERE s.run_id = r.run_id AND s.subject_kind = 'receipt'
                 AND s.store_id = r.store_id AND s.subject_id = r.receipt_no
                 AND f.level IN ('action', 'check'))) AS correct,
            (SELECT MAX(f.data_through) FROM run_file rf JOIN import_file f USING (file_id)
             WHERE rf.run_id = p.run_id AND f.kind = 'processor') AS through,
            (SELECT MAX(f.data_through) FROM run_file rf JOIN import_file f USING (file_id)
             WHERE rf.run_id = p.run_id AND f.kind = 'bank') AS bankThrough,
            (SELECT engine_version FROM run WHERE run.run_id = p.run_id) AS engineVersion
     FROM publication p ORDER BY p.publication_id DESC LIMIT 1`,
  ).first()
  return summarySchema.nullable().parse(row)
}

function insertBank(
  owned: { owner: string; ownerSql: string; ownerValue: number },
  { fundings, balances }: BankReconciliation,
) {
  return [
    ...insertJson({
      ...owned,
      table: 'funding',
      columns: {
        funding_id: 'id',
        store_id: 'store',
        source_kind: 'kind',
        due_date: 'due',
        state: 'state',
        expected_cents: 'expected',
        received_cents: 'received',
      },
      rows: fundings.map(({ id, store, kind, due, state, expected, received }) => ({
        id,
        store,
        kind,
        due,
        state,
        expected,
        received,
      })),
    }),
    ...insertJson({
      ...owned,
      table: 'funding_source',
      columns: {
        source_kind: 'kind',
        source_id: 'id',
        funding_id: 'fundingId',
        expected_cents: 'cents',
      },
      rows: fundings.flatMap(({ id: fundingId, kind, sources }) =>
        sources.map(({ id, cents }) => ({ kind, id, fundingId, cents })),
      ),
    }),
    ...insertJson({
      ...owned,
      table: 'funding_line',
      columns: { line_key: 'key', funding_id: 'fundingId', cents: 'cents' },
      rows: fundings.flatMap(({ id: fundingId, lines }) =>
        lines.map(({ key, cents }) => ({ key, fundingId, cents })),
      ),
    }),
    ...insertJson({
      ...owned,
      table: 'store_balance',
      columns: {
        holder_store: 'holder',
        owed_store: 'owed',
        source_kind: 'sourceKind',
        source_id: 'sourceId',
        cents: 'cents',
      },
      rows: balances,
    }),
  ]
}

function insertRunFiles(
  owned: { owner: string; ownerSql: string; ownerValue: number },
  files: { id: number }[],
) {
  return insertJson({
    ...owned,
    table: 'run_file',
    columns: { file_id: 'id' },
    rows: files.map(({ id }) => ({ id })),
  })
}

async function publish(
  ...[{ findings, results, links, bank }, { files, setup, comparison }]: Parameters<
    RunStore['publish']
  >
): Promise<void> {
  const [next] = await readAll({
    schema: z.object({ id: z.int() }),
    sql: 'SELECT COALESCE(MAX(run_id), 0) + 1 AS id FROM run',
  })
  const runId = next?.id ?? 1
  const allFindings = [...findings, ...bank.findings]
  const now = new Date().toISOString()
  const owned = { owner: 'run_id', ownerSql: '?1', ownerValue: runId }
  const subjects = allFindings.flatMap(({ key, subjects: list }) =>
    list.map(({ kind, store, id }) => ({ key, kind, store, id })),
  )
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO run (run_id, finished_at, engine_version, rules, compared_run_id)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(runId, now, ENGINE_VERSION, JSON.stringify(setup), comparison?.runId ?? null),
    ...insertRunFiles(owned, files),
    ...insertJson({
      ...owned,
      table: 'card_link',
      columns: {
        txn_id: 'txnId',
        store_id: 'store',
        receipt_no: 'no',
        cents: 'cents',
        basis: 'basis',
        reason: 'reason',
      },
      rows: links,
    }),
    ...insertJson({
      ...owned,
      table: 'receipt_result',
      columns: {
        store_id: 'store',
        receipt_no: 'no',
        file_id: 'fileId',
        line_no: 'line',
        state: 'state',
        booked_cents: 'booked',
        charged_cents: 'charged',
        refunded_cents: 'refunded',
        surcharge_cents: 'surcharge',
      },
      rows: results,
    }),
    ...insertJson({
      ...owned,
      table: 'finding',
      columns: {
        finding_key: 'key',
        kind: 'kind',
        level: 'level',
        store_id: 'store',
        business_date: 'day',
        cents: 'cents',
        label: 'label',
        detail: 'detail',
        next_step: 'nextStep',
      },
      rows: allFindings,
    }),
    ...insertJson({
      ...owned,
      table: 'finding_subject',
      columns: { finding_key: 'key', subject_kind: 'kind', store_id: 'store', subject_id: 'id' },
      rows: subjects,
    }),
    ...insertBank(owned, bank),
    ...(comparison ? insertChanges(owned, comparison) : []),
    env.DB.prepare('INSERT INTO publication (run_id, at) VALUES (?, ?)').bind(runId, now),
  ])
}

export const runStore: RunStore = {
  publish,
  summary: readSummary,
  findings: readFindings,
  deposits: readDeposits,
  balances: readBalances,
  stores: readStores,
  dataFrom: readDataFrom,
  history: readHistory,
  changes: readChanges,
}
