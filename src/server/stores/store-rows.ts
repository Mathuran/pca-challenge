import { env } from 'cloudflare:workers'
import { z } from 'zod'

import type { StoreView } from '#/lib/shared/report'

import { readAll } from './d1'

const storeSchema: z.ZodType<StoreView> = z.object({
  id: z.string(),
  city: z.string(),
  account: z.string().nullable(),
  sales: z.int(),
  checked: z.int(),
  correct: z.int(),
})

export function readStores(runId: number): Promise<StoreView[]> {
  return readAll({
    schema: storeSchema,
    sql: `WITH problems AS (
            SELECT DISTINCT s.store_id, s.subject_id
            FROM finding_subject s JOIN finding f USING (run_id, finding_key)
            WHERE s.run_id = ?1 AND s.subject_kind = 'receipt' AND f.level IN ('action', 'check')
          )
          SELECT st.store_id AS id, substr(st.city, 1, instr(st.city || ',', ',') - 1) AS city,
            (SELECT a.account FROM bank_account a WHERE a.store_id = st.store_id
             ORDER BY a.valid_from DESC, a.rule_id DESC LIMIT 1) AS account,
            (SELECT COALESCE(SUM(r.booked_cents), 0) FROM receipt_result r
             WHERE r.run_id = ?1 AND r.store_id = st.store_id) AS sales,
            (SELECT COUNT(*) FROM receipt_result r
             WHERE r.run_id = ?1 AND r.store_id = st.store_id) AS checked,
            (SELECT COUNT(*) FROM receipt_result r
             WHERE r.run_id = ?1 AND r.store_id = st.store_id AND r.state = 'settled'
               AND NOT EXISTS (SELECT 1 FROM problems p
                 WHERE p.store_id = r.store_id AND p.subject_id = r.receipt_no)) AS correct
          FROM store st ORDER BY st.store_id`,
    values: [runId],
  })
}

export async function readDataFrom(runId: number): Promise<string | null> {
  const row = await env.DB.prepare(
    `SELECT MIN(f.data_from) AS day FROM run_file rf JOIN import_file f USING (file_id)
     WHERE rf.run_id = ? AND f.kind = 'processor'`,
  )
    .bind(runId)
    .first()
  return z.object({ day: z.string().nullable() }).parse(row).day
}
