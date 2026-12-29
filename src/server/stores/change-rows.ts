import { env } from 'cloudflare:workers'
import { z } from 'zod'

import type { ExplainedChange } from '#/lib/recon/changes'
import { findingKindSchema, levelSchema } from '#/lib/recon/finding-kinds'
import type { RunComparison, RunRecord, StoredChange } from '#/server/services/ports'

import { insertJson, readAll } from './d1'

const runSchema: z.ZodType<RunRecord> = z.object({
  runId: z.int(),
  comparedTo: z.int().nullable(),
  fileIds: z
    .string()
    .transform((text): unknown => JSON.parse(text))
    .pipe(z.array(z.int())),
})

export function readHistory(): Promise<RunRecord[]> {
  return readAll({
    schema: runSchema,
    sql: `SELECT p.run_id AS runId, r.compared_run_id AS comparedTo,
                 (SELECT json_group_array(file_id) FROM run_file WHERE run_id = p.run_id) AS fileIds
          FROM publication p JOIN run r USING (run_id) ORDER BY p.publication_id`,
  })
}

const changeSchema = z.object({
  key: z.string(),
  change: z.enum(['opened', 'changed', 'cleared', 'arrived']),
  store: z.string(),
  label: z.string(),
  beforeKind: findingKindSchema.nullable(),
  beforeLevel: levelSchema.nullable(),
  beforeCents: z.int().nullable(),
  afterKind: findingKindSchema.nullable(),
  afterLevel: levelSchema.nullable(),
  afterCents: z.int().nullable(),
  afterLabel: z.string().nullable(),
  detail: z.string().nullable(),
  nextStep: z.string().nullable(),
})

const causeSchema = z.object({ key: z.string(), fileId: z.int() })

export async function readChanges(runId: number): Promise<StoredChange[]> {
  const [changes, causes] = await env.DB.batch([
    env.DB.prepare(
      `SELECT c.change_key AS key, c.change, c.store_id AS store, c.label,
              c.before_kind AS beforeKind, c.before_level AS beforeLevel,
              c.before_cents AS beforeCents, f.kind AS afterKind, f.level AS afterLevel,
              f.cents AS afterCents, f.label AS afterLabel, f.detail, f.next_step AS nextStep
       FROM finding_change c
       LEFT JOIN finding f ON f.run_id = c.run_id AND f.finding_key = c.after_key
       WHERE c.run_id = ?
       ORDER BY ABS(COALESCE(NULLIF(f.cents, 0), c.before_cents, 0)) DESC, c.change_key`,
    ).bind(runId),
    env.DB.prepare(
      `SELECT change_key AS key, file_id AS fileId FROM finding_change_file
       WHERE run_id = ? ORDER BY file_id`,
    ).bind(runId),
  ])
  const files = Map.groupBy(z.array(causeSchema).parse(causes?.results), ({ key }) => key)
  return z
    .array(changeSchema)
    .parse(changes?.results)
    .map((change) =>
      Object.assign(change, { fileIds: (files.get(change.key) ?? []).map(({ fileId }) => fileId) }),
    )
}

function toRow({ key, change, before, after }: ExplainedChange) {
  const found = before ?? after
  return {
    key,
    change,
    store: found?.store,
    label: found?.label,
    beforeKind: before?.kind ?? null,
    beforeLevel: before?.level ?? null,
    beforeCents: before?.cents ?? null,
    afterKey: after?.key ?? null,
  }
}

export function insertChanges(
  owned: { owner: string; ownerSql: string; ownerValue: number },
  { changes }: RunComparison,
) {
  return [
    ...insertJson({
      ...owned,
      table: 'finding_change',
      columns: {
        change_key: 'key',
        change: 'change',
        store_id: 'store',
        label: 'label',
        before_kind: 'beforeKind',
        before_level: 'beforeLevel',
        before_cents: 'beforeCents',
        after_key: 'afterKey',
      },
      rows: changes.map((change) => toRow(change)),
    }),
    ...insertJson({
      ...owned,
      table: 'finding_change_file',
      columns: { change_key: 'key', file_id: 'fileId' },
      rows: changes.flatMap(({ key, fileIds }) => fileIds.map((fileId) => ({ key, fileId }))),
    }),
  ]
}
