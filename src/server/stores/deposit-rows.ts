import { env } from 'cloudflare:workers'
import { z } from 'zod'

import type { StoredBalance, StoredDeposit } from '#/server/services/ports'

import { readAll } from './d1'

const depositSchema = z.object({
  id: z.string(),
  store: z.string(),
  due: z.string(),
  state: z.enum(['not_due', 'no_file', 'missing', 'received', 'different']),
  expected: z.int(),
  received: z.int(),
})

const batchSchema = z.object({ depositId: z.string(), batch: z.string(), day: z.string() })

const lineSchema = z.object({
  depositId: z.string(),
  account: z.string(),
  postedDate: z.string(),
  cents: z.int(),
  heldBy: z.string().nullable(),
  fileName: z.string(),
  line: z.int(),
})

export async function readDeposits(runId: number): Promise<StoredDeposit[]> {
  const [deposits, batches, lines] = await env.DB.batch([
    env.DB.prepare(
      `SELECT funding_id AS id, store_id AS store, due_date AS due, state,
              expected_cents AS expected, received_cents AS received
       FROM funding WHERE run_id = ? AND source_kind = 'batch' ORDER BY store_id, funding_id`,
    ).bind(runId),
    env.DB.prepare(
      `SELECT fs.funding_id AS depositId, fs.source_id AS batch,
              (SELECT t.batch_date FROM txn_row t WHERE t.batch_id = fs.source_id LIMIT 1) AS day
       FROM funding_source fs WHERE fs.run_id = ? AND fs.source_kind = 'batch'
       ORDER BY fs.source_id`,
    ).bind(runId),
    env.DB.prepare(
      `SELECT fl.funding_id AS depositId, b.account, b.posted_date AS postedDate, fl.cents,
              CASE WHEN fl.cents > 0 THEN sb.holder_store ELSE sb.owed_store END AS heldBy,
              i.name AS fileName, b.line_no AS line
       FROM funding_line fl
       JOIN funding f USING (run_id, funding_id)
       JOIN bank_row b ON fl.line_key =
         b.account || '|' || b.posted_date || '|' || b.description || '|' || b.cents || '|' || b.copy_no
       JOIN run_file rf ON rf.run_id = fl.run_id AND rf.file_id = b.file_id
       JOIN import_file i ON i.file_id = b.file_id
       LEFT JOIN store_balance sb ON sb.run_id = fl.run_id AND sb.source_kind = 'bank_line'
        AND sb.source_id = fl.line_key
       WHERE fl.run_id = ? AND f.source_kind = 'batch'
       GROUP BY fl.line_key ORDER BY b.posted_date`,
    ).bind(runId),
  ])
  const batchesOf = Map.groupBy(
    z.array(batchSchema).parse(batches?.results),
    (row) => row.depositId,
  )
  const linesOf = Map.groupBy(z.array(lineSchema).parse(lines?.results), (row) => row.depositId)
  return z
    .array(depositSchema)
    .parse(deposits?.results)
    .map((deposit) =>
      Object.assign(deposit, {
        days: (batchesOf.get(deposit.id) ?? []).map(({ day }) => day),
        batches: (batchesOf.get(deposit.id) ?? []).map(({ batch }) => batch),
        lines: (linesOf.get(deposit.id) ?? []).map(
          ({ account, postedDate, cents, heldBy, fileName, line }) => ({
            account,
            postedDate,
            cents,
            heldBy,
            fileName,
            line,
          }),
        ),
      }),
    )
}

const balanceSchema: z.ZodType<StoredBalance> = z.object({
  holder: z.string(),
  owed: z.string(),
  cents: z.int(),
  sourceKind: z.enum(['txn', 'bank_line']),
  sourceId: z.string(),
  receipt: z.string().nullable(),
  basis: z.string().nullable(),
  charge: z.int().nullable(),
  postedDate: z.string().nullable(),
  account: z.string().nullable(),
})

export function readBalances(runId: number): Promise<StoredBalance[]> {
  return readAll({
    schema: balanceSchema,
    sql: `SELECT sb.holder_store AS holder, sb.owed_store AS owed, sb.cents,
                 sb.source_kind AS sourceKind, sb.source_id AS sourceId,
                 cl.receipt_no AS receipt, cl.basis, cl.cents AS charge,
                 b.posted_date AS postedDate, b.account
          FROM store_balance sb
          LEFT JOIN card_link cl ON cl.run_id = sb.run_id AND sb.source_kind = 'txn'
           AND cl.txn_id = sb.source_id
          LEFT JOIN bank_row b ON sb.source_kind = 'bank_line' AND sb.source_id =
            b.account || '|' || b.posted_date || '|' || b.description || '|' || b.cents || '|' || b.copy_no
          WHERE sb.run_id = ? GROUP BY sb.source_kind, sb.source_id ORDER BY sb.cents DESC`,
    values: [runId],
  })
}
