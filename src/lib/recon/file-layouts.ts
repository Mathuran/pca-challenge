import { z } from 'zod'

import { parseCents } from '#/lib/shared/money'

export const STANDARD_HEADER =
  'receipt_id,store_code,posted_at,customer_ref,tender,card_last4,amount,source_doc'
export const SPLIT_TIME_HEADER = 'Receipt No,Date,Time,Cust #,Pay Type,Last 4,Amount,RO/Deal'
export const PROCESSOR_HEADER =
  'settlement_batch,txn_id,merchant_id,card_last4,txn_time_utc,type,gross_amount,fee,net_amount,reference'
export const BANK_HEADER = 'posted_date,account,description,amount'

const money = z.string().transform((text, context) => {
  const cents = parseCents(text)
  if (cents === null) {
    context.addIssue({ code: 'custom', message: `"${text}" is not an amount` })
    return z.NEVER
  }
  return cents
})

interface RawReceipt {
  storeInFile: string | null
  no: string
  postedLocal: string
  customer: string
  tender: string
  last4: string | null
  cardKind: string | null
  cents: number
  document: string
}

const standardRow = z
  .object({
    receipt_id: z.string(),
    store_code: z.string(),
    posted_at: z.string().transform((text) => text.replace(' ', 'T')),
    customer_ref: z.string().transform((text) => text.replace(/^CUST-/u, '')),
    tender: z.string(),
    card_last4: z.string(),
    amount: money,
    source_doc: z.string(),
  })
  .transform((row): RawReceipt => ({
    storeInFile: row.store_code,
    no: row.receipt_id,
    postedLocal: row.posted_at,
    customer: row.customer_ref,
    tender: row.tender,
    last4: row.card_last4 === '' ? null : row.card_last4,
    cardKind: null,
    cents: row.amount,
    document: row.source_doc,
  }))

const CLOCK = /^(\d\d)\/(\d\d)\/(\d{4}) (\d{1,2}):(\d\d) (AM|PM)$/u

function toLocalTimestamp(text: string): string {
  const [, month, dayOfMonth, year, hour, minute, half] = CLOCK.exec(text) ?? []
  const hours = (Number(hour) % 12) + (half === 'PM' ? 12 : 0)
  return hour === undefined
    ? text
    : `${year}-${month}-${dayOfMonth}T${String(hours).padStart(2, '0')}:${minute}:00`
}

const splitTimeRow = z
  .object({
    'Receipt No': z.string(),
    Date: z.string(),
    Time: z.string(),
    'Cust #': z.string(),
    'Pay Type': z.string(),
    'Last 4': z.string(),
    Amount: money,
    'RO/Deal': z.string(),
  })
  .transform((row): RawReceipt => {
    const isCard = row['Pay Type'] === 'CREDIT' || row['Pay Type'] === 'DEBIT'
    return {
      storeInFile: null,
      no: row['Receipt No'],
      postedLocal: toLocalTimestamp(`${row.Date} ${row.Time}`),
      customer: row['Cust #'],
      tender: isCard ? 'CARD' : row['Pay Type'],
      last4: row['Last 4'] === '' ? null : row['Last 4'],
      cardKind: isCard ? row['Pay Type'] : null,
      cents: row.Amount,
      document: row['RO/Deal'],
    }
  })

export const processorRow = z
  .object({
    settlement_batch: z.string().regex(/^B-\d{8}-/u, 'is not a batch number'),
    txn_id: z.string(),
    merchant_id: z.string(),
    card_last4: z.string(),
    txn_time_utc: z.string(),
    type: z.string(),
    gross_amount: money,
    fee: money,
    net_amount: money,
    reference: z.string(),
  })
  .transform((row) => ({
    id: row.txn_id,
    batchId: row.settlement_batch,
    batchDate: row.settlement_batch.replace(/^B-(\d{4})(\d\d)(\d\d)-.*$/u, '$1-$2-$3'),
    merchantId: row.merchant_id,
    last4: row.card_last4,
    utc: row.txn_time_utc,
    kind: row.type,
    gross: row.gross_amount,
    fee: row.fee,
    net: row.net_amount,
    reference: row.reference === '' ? null : row.reference,
  }))

export const bankRow = z
  .object({ posted_date: z.string(), account: z.string(), description: z.string(), amount: money })
  .transform((row) => ({
    postedDate: row.posted_date,
    account: row.account,
    description: row.description,
    cents: row.amount,
  }))

export function receiptLayout(header: string): z.ZodType<RawReceipt> {
  return header === STANDARD_HEADER ? standardRow : splitTimeRow
}
