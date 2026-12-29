import { z } from 'zod'

const day = z.iso.date()
const last4 = z.string().regex(/^\d{4}$/u, 'must be 4 digits')
const sourceLine = { line: z.int().positive(), raw: z.string() }

const receiptBase = z.object({
  ...sourceLine,
  store: z.string().min(1),
  no: z.string().min(1),
  postedLocal: z.iso.datetime({ local: true }),
  postedUtc: z.iso.datetime(),
  customer: z.string(),
  cents: z.int(),
  document: z.string(),
})

export const cardKindSchema = z.enum(['CREDIT', 'DEBIT'])

export const receiptSchema = z.discriminatedUnion('tender', [
  receiptBase.extend({ tender: z.literal('CARD'), last4, cardKind: cardKindSchema.nullable() }),
  receiptBase.extend({
    tender: z.enum(['CASH', 'CHECK']),
    last4: z.null(),
    cardKind: z.null(),
  }),
])

export const txnSchema = z
  .object({
    ...sourceLine,
    id: z.string().min(1),
    batchId: z.string().min(1),
    batchDate: day,
    merchantId: z.string().min(1),
    last4,
    utc: z.iso.datetime(),
    kind: z.enum(['SALE', 'REFUND']),
    gross: z.int(),
    fee: z.int(),
    net: z.int(),
    reference: z.string().min(1).nullable(),
  })
  .refine((txn) => txn.gross - txn.fee === txn.net, 'gross less fee is not net')
  .refine((txn) => (txn.kind === 'REFUND') === txn.gross < 0, 'refunds must be negative')

export const bankLineSchema = z.object({
  ...sourceLine,
  postedDate: day,
  account: z.string().min(1),
  description: z.string(),
  cents: z.int(),
  copyNo: z.int().positive(),
})

export type Receipt = z.infer<typeof receiptSchema>
export type CardReceipt = Extract<Receipt, { tender: 'CARD' }>
export type Txn = z.infer<typeof txnSchema>
export type BankLine = z.infer<typeof bankLineSchema>

export type FileContents =
  | { kind: 'cashiering'; store: string; rows: Receipt[] }
  | { kind: 'processor'; rows: Txn[] }
  | { kind: 'bank'; rows: BankLine[] }

export type ParsedFile = { name: string; dataFrom: string; dataThrough: string } & FileContents

export type LoadedFile = ParsedFile & { id: number }
