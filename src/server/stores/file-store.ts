import { env } from 'cloudflare:workers'
import { z } from 'zod'

import { bankLineSchema, receiptSchema, txnSchema } from '#/lib/recon/facts'
import type { LoadedFile } from '#/lib/recon/facts'
import { PARSER_VERSION } from '#/lib/recon/read-file'
import type { FileRecord } from '#/lib/shared/overview'
import type { FileStore, NewFile } from '#/server/services/ports'

import { OPERATOR, insertJson, readAll } from './d1'
import { ROW_TABLES } from './row-tables'

const fileRecordSchema: z.ZodType<FileRecord> = z.object({
  id: z.int(),
  name: z.string(),
  kind: z.enum(['cashiering', 'processor', 'bank']),
  store: z.string().nullable(),
  dataFrom: z.string(),
  dataThrough: z.string(),
  rowCount: z.int(),
  loadedAt: z.string(),
  status: z.enum(['active', 'held', 'withdrawn']),
  reason: z.string(),
})

const listFiles = () =>
  readAll({
    schema: fileRecordSchema,
    sql: `SELECT f.file_id AS id, f.name, f.kind, f.store_id AS store, f.data_from AS dataFrom,
            f.data_through AS dataThrough, f.row_count AS rowCount, f.loaded_at AS loadedAt,
            s.status, s.reason
     FROM import_file f JOIN import_file_status s ON s.status_id =
       (SELECT MAX(status_id) FROM import_file_status WHERE file_id = f.file_id)
     ORDER BY f.file_id`,
  })

async function readRows(record: FileRecord): Promise<LoadedFile> {
  const { id, name, dataFrom, dataThrough } = record
  const base = { id, name, dataFrom, dataThrough }
  switch (record.kind) {
    case 'cashiering':
      return {
        ...base,
        kind: 'cashiering',
        store: record.store ?? '',
        rows: await readAll({
          schema: receiptSchema,
          sql: `SELECT line_no AS line, raw, store_id AS store, receipt_no AS no,
                  posted_local AS postedLocal, posted_utc AS postedUtc, customer, tender,
                  card_kind AS cardKind, last4, cents, document
           FROM receipt_row WHERE file_id = ? ORDER BY line_no`,
          values: [id],
        }),
      }
    case 'processor':
      return {
        ...base,
        kind: 'processor',
        rows: await readAll({
          schema: txnSchema,
          sql: `SELECT line_no AS line, raw, txn_id AS id, batch_id AS batchId,
                  batch_date AS batchDate, merchant_id AS merchantId, last4, txn_utc AS utc,
                  kind, gross_cents AS gross, fee_cents AS fee, net_cents AS net, reference
           FROM txn_row WHERE file_id = ? ORDER BY line_no`,
          values: [id],
        }),
      }
    case 'bank':
      return {
        ...base,
        kind: 'bank',
        rows: await readAll({
          schema: bankLineSchema,
          sql: `SELECT line_no AS line, raw, posted_date AS postedDate, account, description, cents,
                  copy_no AS copyNo
           FROM bank_row WHERE file_id = ? ORDER BY line_no`,
          values: [id],
        }),
      }
    default: {
      const exhaustive: never = record.kind
      return exhaustive
    }
  }
}

const FILE_BY_HASH = '(SELECT file_id FROM import_file WHERE sha256 = ?1)'

function insertFile({ file, sha256, status, reason }: NewFile, now: string) {
  return [
    env.DB.prepare(
      `INSERT INTO import_file (sha256, name, kind, store_id, data_from, data_through, row_count,
         parser_version, loaded_at, loaded_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      sha256,
      file.name,
      file.kind,
      file.kind === 'cashiering' ? file.store : null,
      file.dataFrom,
      file.dataThrough,
      file.rows.length,
      PARSER_VERSION,
      now,
      OPERATOR,
    ),
    ...insertJson({
      ...ROW_TABLES[file.kind],
      owner: 'file_id',
      ownerSql: FILE_BY_HASH,
      ownerValue: sha256,
      rows: file.rows,
    }),
    env.DB.prepare(
      `INSERT INTO import_file_status (file_id, status, reason, at, by)
       VALUES (${FILE_BY_HASH}, ?2, ?3, ?4, ?5)`,
    ).bind(sha256, status, reason, now, OPERATOR),
  ]
}

export const fileStore: FileStore = {
  list: listFiles,

  async loadByIds(ids) {
    const wanted = new Set(ids)
    const records = await listFiles()
    return Promise.all(records.filter(({ id }) => wanted.has(id)).map((record) => readRows(record)))
  },

  async load(...statuses) {
    const records = await listFiles()
    return Promise.all(
      records.filter(({ status }) => statuses.includes(status)).map((record) => readRows(record)),
    )
  },

  async knownHashes(hashes) {
    const found = await readAll({
      schema: z.object({ sha256: z.string() }),
      sql: 'SELECT sha256 FROM import_file WHERE sha256 IN (SELECT value FROM json_each(?))',
      values: [JSON.stringify(hashes)],
    })
    return new Set(found.map(({ sha256 }) => sha256))
  },

  async save(files) {
    const now = new Date().toISOString()
    await env.DB.batch(files.flatMap((file) => insertFile(file, now)))
  },

  async setStatus(changes) {
    const now = new Date().toISOString()
    await env.DB.batch(
      changes.map(({ fileId, status, reason, replacedBy }) =>
        env.DB.prepare(
          `INSERT INTO import_file_status (file_id, status, replaced_by, reason, at, by)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).bind(fileId, status, replacedBy, reason, now, OPERATOR),
      ),
    )
  },
}
