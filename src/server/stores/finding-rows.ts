import { env } from 'cloudflare:workers'
import { z } from 'zod'

import { findingKindSchema, levelSchema } from '#/lib/recon/finding-kinds'
import type { StoredFinding } from '#/server/services/ports'

const findingSchema = z.object({
  key: z.string(),
  kind: findingKindSchema,
  level: levelSchema,
  store: z.string(),
  day: z.string(),
  cents: z.int(),
  label: z.string(),
  detail: z.string(),
  nextStep: z.string(),
})

const evidenceSchema = z.object({
  key: z.string(),
  source: z.enum(['receipt', 'processor', 'batch', 'bank']),
  id: z.string(),
  place: z.string(),
  at: z.string(),
  last4: z.string().nullable(),
  cents: z.int(),
  fileName: z.string(),
  line: z.int(),
  lastLine: z.int(),
  raw: z.string(),
  batch: z.string().nullable(),
  customer: z.string().nullable(),
  document: z.string().nullable(),
  merchant: z.string().nullable(),
  fee: z.int().nullable(),
  net: z.int().nullable(),
})

const EVIDENCE_QUERIES = [
  `SELECT s.finding_key AS key, 'receipt' AS source, r.receipt_no AS id, r.store_id AS place,
          r.posted_local AS at, r.last4, r.cents, f.name AS fileName, r.line_no AS line,
          r.line_no AS lastLine, r.raw,
          NULL AS batch, r.customer, r.document, NULL AS merchant, NULL AS fee, NULL AS net
   FROM finding_subject s
   JOIN run_file rf ON rf.run_id = s.run_id
   JOIN receipt_row r ON r.file_id = rf.file_id AND r.store_id = s.store_id
    AND r.receipt_no = s.subject_id
   JOIN import_file f ON f.file_id = r.file_id
   WHERE s.run_id = ? AND s.subject_kind = 'receipt'
   ORDER BY f.data_through, f.file_id, r.line_no`,
  `SELECT s.finding_key AS key, 'receipt' AS source, r.receipt_no AS id, r.store_id AS place,
          r.posted_local AS at, r.last4, r.cents, f.name AS fileName, r.line_no AS line,
          r.line_no AS lastLine, r.raw,
          NULL AS batch, r.customer, r.document, NULL AS merchant, NULL AS fee, NULL AS net
   FROM finding_subject s
   JOIN run_file rf ON rf.run_id = s.run_id
   JOIN receipt_row r ON r.file_id = rf.file_id AND r.store_id = s.store_id
    AND r.tender <> 'CARD' AND substr(r.posted_local, 1, 10) = s.subject_id
   JOIN import_file f ON f.file_id = r.file_id
   WHERE s.run_id = ? AND s.subject_kind = 'till_day'
   ORDER BY r.posted_local, f.data_through, f.file_id`,
  `SELECT s.finding_key AS key, 'batch' AS source, t.batch_id AS id, s.store_id AS place,
          t.batch_date AS at, NULL AS last4, SUM(t.net_cents) AS cents, f.name AS fileName,
          MIN(t.line_no) AS line, MAX(t.line_no) AS lastLine,
          COUNT(*) || ' transactions, after fees' AS raw,
          t.batch_id AS batch, NULL AS customer, NULL AS document, NULL AS merchant,
          NULL AS fee, NULL AS net
   FROM finding_subject s
   JOIN run_file rf ON rf.run_id = s.run_id
   JOIN txn_row t ON t.file_id = rf.file_id AND t.batch_id = s.subject_id
   JOIN import_file f ON f.file_id = t.file_id
   WHERE s.run_id = ? AND s.subject_kind = 'batch'
   GROUP BY s.finding_key, t.batch_id, f.file_id
   ORDER BY t.batch_date, f.file_id`,
  `SELECT s.finding_key AS key, 'processor' AS source, t.txn_id AS id, s.store_id AS place,
          t.txn_utc AS at, t.last4, t.gross_cents AS cents, f.name AS fileName,
          t.line_no AS line, t.line_no AS lastLine, t.raw,
          t.batch_id AS batch, NULL AS customer, NULL AS document, t.merchant_id AS merchant,
          t.fee_cents AS fee, t.net_cents AS net
   FROM finding_subject s
   JOIN run_file rf ON rf.run_id = s.run_id
   JOIN txn_row t ON t.file_id = rf.file_id AND t.txn_id = s.subject_id
   JOIN import_file f ON f.file_id = t.file_id
   WHERE s.run_id = ? AND s.subject_kind = 'txn'
   ORDER BY t.txn_utc, f.file_id`,
  `SELECT s.finding_key AS key, 'bank' AS source, b.description AS id, b.account AS place,
          b.posted_date AS at, NULL AS last4, b.cents, f.name AS fileName, b.line_no AS line,
          b.line_no AS lastLine, b.raw,
          NULL AS batch, NULL AS customer, NULL AS document, NULL AS merchant, NULL AS fee, NULL AS net
   FROM finding_subject s
   JOIN run_file rf ON rf.run_id = s.run_id
   JOIN bank_row b ON b.file_id = rf.file_id
    AND b.account || '|' || b.posted_date || '|' || b.description || '|' || b.cents || '|' || b.copy_no
      = s.subject_id
   JOIN import_file f ON f.file_id = b.file_id
   WHERE s.run_id = ? AND s.subject_kind = 'bank_line'
   ORDER BY b.posted_date, f.file_id`,
]

export async function readFindings(runId: number): Promise<StoredFinding[]> {
  const [findings, ...evidenceRows] = await env.DB.batch([
    env.DB.prepare(
      `SELECT finding_key AS key, kind, level, store_id AS store, business_date AS day, cents,
              label, detail, next_step AS nextStep
       FROM finding WHERE run_id = ? ORDER BY ABS(cents) DESC, finding_key`,
    ).bind(runId),
    ...EVIDENCE_QUERIES.map((sql) => env.DB.prepare(sql).bind(runId)),
  ])
  const evidence = Map.groupBy(
    z.array(evidenceSchema).parse(evidenceRows.flatMap(({ results }) => results)),
    ({ key }) => key,
  )
  return z
    .array(findingSchema)
    .parse(findings?.results)
    .map((finding) => Object.assign(finding, { evidence: evidence.get(finding.key) ?? [] }))
}
