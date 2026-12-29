import { env } from 'cloudflare:workers'

import { setupSchema } from '#/lib/recon/setup'
import type { Setup } from '#/lib/recon/setup'
import type { SetupStore } from '#/server/services/ports'

async function readSetup(): Promise<Setup> {
  const [stores, merchants, settlement, fees, surcharges, accounts] = await env.DB.batch([
    env.DB.prepare('SELECT store_id AS id, city, time_zone AS timeZone FROM store'),
    env.DB.prepare(
      `SELECT rule_id AS ruleId, valid_from AS validFrom, merchant_id AS merchantId,
              store_id AS store FROM merchant_account`,
    ),
    env.DB.prepare(
      `SELECT rule_id AS ruleId, valid_from AS validFrom, store_id AS store,
              closes_minute AS closesMinute, posting_days AS postingDays FROM settlement_rule`,
    ),
    env.DB.prepare(
      `SELECT rule_id AS ruleId, valid_from AS validFrom, merchant_id AS merchantId,
              basis_points AS basisPoints, fixed_cents AS fixedCents FROM fee_rule`,
    ),
    env.DB.prepare(
      `SELECT rule_id AS ruleId, valid_from AS validFrom, store_id AS store,
              card_kind AS cardKind, basis_points AS basisPoints,
              confirmed_by AS confirmedBy FROM surcharge_rule`,
    ),
    env.DB.prepare(
      `SELECT rule_id AS ruleId, valid_from AS validFrom, account, store_id AS store
       FROM bank_account`,
    ),
  ])
  return setupSchema.parse({
    stores: stores?.results,
    merchants: merchants?.results,
    settlement: settlement?.results,
    fees: fees?.results,
    surcharges: surcharges?.results,
    accounts: accounts?.results,
  })
}

export const setupStore: SetupStore = { read: readSetup }
