import { env } from 'cloudflare:workers'
import { z } from 'zod'

export const OPERATOR = 'operator'

const ROWS_PER_STATEMENT = 1000

interface Query<Row> {
  schema: z.ZodType<Row>
  sql: string
  values?: unknown[]
}

export async function readAll<Row>({ schema, sql, values = [] }: Query<Row>): Promise<Row[]> {
  const { results } = await env.DB.prepare(sql)
    .bind(...values)
    .all()
  return z.array(schema).parse(results)
}

interface JsonInsert {
  table: string
  columns: Record<string, string>
  owner: string
  ownerSql: string
  ownerValue: string | number
  rows: object[]
}

export function insertJson({ table, columns, owner, ownerSql, ownerValue, rows }: JsonInsert) {
  const paths = Object.values(columns).map((path) => `json_extract(value, '$.${path}')`)
  const sql = `INSERT INTO ${table} (${[owner, ...Object.keys(columns)].join(', ')})
    SELECT ${[ownerSql, ...paths].join(', ')} FROM json_each(?2)`
  const chunks = Array.from({ length: Math.ceil(rows.length / ROWS_PER_STATEMENT) }, (_, index) =>
    rows.slice(index * ROWS_PER_STATEMENT, (index + 1) * ROWS_PER_STATEMENT),
  )
  return chunks.map((chunk) => env.DB.prepare(sql).bind(ownerValue, JSON.stringify(chunk)))
}
