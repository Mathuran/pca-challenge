import { z } from 'zod'

import { cardKindSchema } from './facts'

const dated = { ruleId: z.int(), validFrom: z.iso.date() }

export const setupSchema = z.object({
  stores: z.array(z.object({ id: z.string(), city: z.string(), timeZone: z.string() })),
  merchants: z.array(z.object({ ...dated, merchantId: z.string(), store: z.string() })),
  settlement: z.array(
    z.object({
      ...dated,
      store: z.string(),
      closesMinute: z.int(),
      postingDays: z.int().nonnegative(),
    }),
  ),
  accounts: z.array(z.object({ ...dated, account: z.string(), store: z.string() })),
  fees: z.array(
    z.object({ ...dated, merchantId: z.string(), basisPoints: z.int(), fixedCents: z.int() }),
  ),
  surcharges: z.array(
    z.object({
      ...dated,
      store: z.string(),
      cardKind: cardKindSchema,
      basisPoints: z.int(),
      confirmedBy: z.string().nullable(),
    }),
  ),
})

export type Setup = z.infer<typeof setupSchema>

export function inForce<Rule extends { ruleId: number; validFrom: string }>(
  rules: Rule[],
  day: string,
): Rule | undefined {
  return rules
    .filter((rule) => rule.validFrom <= day)
    .toSorted((a, b) => a.validFrom.localeCompare(b.validFrom) || a.ruleId - b.ruleId)
    .at(-1)
}

export function timeZoneOf(setup: Setup, store: string): string {
  const found = setup.stores.find(({ id }) => id === store)
  if (!found) {
    throw new Error(`Store ${store} is not set up`)
  }
  return found.timeZone
}
