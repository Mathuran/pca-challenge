import { z } from 'zod'

import { formatCents } from '#/lib/shared/money'
import type { Level } from '#/lib/shared/overview'

import { BANK_FINDING_KINDS } from './bank-finding-kinds'

export const levelSchema: z.ZodType<Level> = z.enum(['action', 'check', 'waiting', 'closed'])

interface StepInput {
  amount: string
  customer: string
}

interface KindText {
  title: string
  step: (input: StepInput) => string
}

const nothingToDo = () => 'Nothing to do.'

const compareSlip =
  'Compare the slip with the receipt. The sale may be booked under the wrong payment type.'

export const FINDING_KINDS = {
  ...BANK_FINDING_KINDS,
  no_charge_found: {
    title: 'No charge found',
    step: ({ amount, customer }) =>
      `Check the terminal for a declined or unsent charge. If there is none, call customer ${customer} to collect ${amount}.`,
  },
  no_refund_found: {
    title: 'No refund found',
    step: ({ amount, customer }) =>
      `Ask the processor whether a refund was sent. If not, issue ${amount} to customer ${customer}.`,
  },
  batch_missing: {
    title: 'Batch missing from the file',
    step: () => "Ask the processor for this store's batch, then load it.",
  },
  tie_same_customer: {
    title: 'One of these, same customer',
    step: ({ amount, customer }) =>
      `Call customer ${customer}: was this one visit rung up twice, or two sales with ${amount} still owed?`,
  },
  tie_different_customers: {
    title: 'One of these, different customers',
    step: ({ customer }) =>
      `Open both repair orders and find the card slip. Call only the customer whose charge is missing (${customer}).`,
  },
  charged_twice: {
    title: 'Appears charged twice',
    step: ({ amount, customer }) =>
      `Confirm both charges with the processor, then refund ${amount} to customer ${customer}.`,
  },
  charged_twice_refunded: {
    title: 'Charged twice, refunded',
    step: () => 'Book the fee as an expense, or ask the processor to return it.',
  },
  refunded_twice: {
    title: 'Refunded twice',
    step: ({ amount, customer }) =>
      `Confirm both refunds with the processor, then recover ${amount} from customer ${customer}.`,
  },
  same_refund_twice: {
    title: 'Same refund paid twice?',
    step: ({ amount, customer }) =>
      `Check both receipts for customer ${customer}. If it is one refund, recover ${amount}.`,
  },
  underpaid: {
    title: 'Underpaid',
    step: ({ amount, customer }) =>
      `Compare the card slip with the repair order. If the receipt is right, call customer ${customer} to collect ${amount}. If not, correct the receipt.`,
  },
  overcharged: {
    title: 'Overcharged',
    step: ({ amount, customer }) =>
      `Compare the card slip with the repair order. If the receipt is right, refund ${amount} to customer ${customer}.`,
  },
  refunded_too_much: {
    title: 'Refunded too much',
    step: ({ amount }) =>
      `Compare the refund slip with the receipt, then recover ${amount} or correct the receipt.`,
  },
  refunded_too_little: {
    title: 'Refunded too little',
    step: ({ amount, customer }) =>
      `Compare the refund slip with the receipt. Customer ${customer} may be owed ${amount}.`,
  },
  refund_without_receipt: {
    title: 'Refund with no receipt',
    step: ({ amount, customer }) =>
      `Ask who approved the refund to customer ${customer}, then write the refund receipt for ${amount}.`,
  },
  wrong_store: {
    title: 'Settled at the wrong store',
    step: ({ amount }) =>
      `Confirm which store made the sale, then move ${amount} between stores. Check why the terminal used the other merchant ID.`,
  },
  inferred_match: {
    title: 'Matched by inference',
    step: () => 'Find the processor slip and confirm it belongs to this receipt.',
  },
  refund_other_card: {
    title: 'Refund went to another card',
    step: ({ customer }) =>
      `Hold this for a manager. Confirm with customer ${customer} which card was refunded.`,
  },
  different_card: {
    title: 'Different card number',
    step: ({ customer }) => `Compare the card slip with the receipt for customer ${customer}.`,
  },
  settled_late: { title: 'Settled late', step: nothingToDo },
  sale_reversed: {
    title: 'Sale reversed in the books',
    step: ({ amount, customer }) =>
      `Ask why the sale was reversed. If the work was done, customer ${customer} may still owe ${amount}.`,
  },
  offsetting_customers: {
    title: 'Sale and refund, different customers',
    step: () =>
      'Open both repair orders. If they are unrelated, one customer was never charged and the other never refunded.',
  },
  not_settled_yet: {
    title: 'Not settled yet',
    step: () => 'Nothing yet. Load the next processor file.',
  },
  no_receipt: {
    title: 'No receipt',
    step: () =>
      'Pull the slip and terminal log to see who rang it up. If a sale is found, book it. If nobody recognizes it, treat it as possible misuse and involve a manager.',
  },
  card_money_on_cash_receipt: {
    title: 'Card money on a cash receipt',
    step: () => compareSlip,
  },
  card_money_on_check_receipt: {
    title: 'Card money on a check receipt',
    step: () => compareSlip,
  },
  older_receipt: {
    title: 'Receipt is older than the files',
    step: () => 'Look up the older receipt and confirm the amount.',
  },
  surcharge: {
    title: 'Surcharge not on the receipts',
    step: ({ amount }) =>
      `Confirm the store adds this fee and decide which account ${amount} belongs in.`,
  },
  receipt_changed: {
    title: 'Receipt changed after the fact',
    step: () => 'Ask who changed it and why, and keep the slip.',
  },
  wrong_fee: {
    title: 'Wrong fee',
    step: () => 'Compare with the processor contract and ask for a correction.',
  },
} satisfies Record<string, KindText>

export type FindingKind = keyof typeof FINDING_KINDS

export const findingKindSchema = z.custom<FindingKind>(
  (value) => typeof value === 'string' && Object.hasOwn(FINDING_KINDS, value),
)

export function isBankFinding(kind: FindingKind): boolean {
  return Object.hasOwn(BANK_FINDING_KINDS, kind)
}

export interface Subject {
  kind: 'receipt' | 'txn' | 'batch' | 'bank_line' | 'till_day'
  store: string
  id: string
}

export interface Finding {
  key: string
  kind: FindingKind
  level: Level
  store: string
  day: string
  cents: number
  label: string
  detail: string
  nextStep: string
  subjects: Subject[]
}

export type FindingInput = Omit<Finding, 'key' | 'label' | 'nextStep'> & {
  customer?: string
  label?: string
  about?: Subject[]
}

export function createFinding(finding: FindingInput): Finding {
  const { customer = '', label, about = finding.subjects, ...input } = finding
  const ids = about.map(({ store, id }) => `${store}:${id}`).toSorted()
  return {
    ...input,
    key: [input.kind, ...(ids.length > 0 ? ids : [input.store])].join('|'),
    label: label ?? input.subjects.map(({ id }) => id).join(', '),
    nextStep: FINDING_KINDS[input.kind].step({
      amount: formatCents(Math.abs(input.cents)),
      customer,
    }),
  }
}
