# Ontology and comparison with the schema

The CPA reviewer wrote the ontology from the brief, the raw files and the prototype, without opening the schema. This page condenses it and shows how the first full schema handled each part.

The app now uses [a smaller schema](../../migrations/0001_reconciliation.sql). Rules that were views and triggers are TypeScript. These tables wait until their feature is built: `link_decision`, `correction`, `correction_proof`, `dispute_event` and `period_event`. "Tested" below refers to the first schema.

## Concepts

| Concept               | What makes two the same                     | How that can fail                                                | In the schema                         |
| --------------------- | ------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------- |
| Store                 | Store code                                  |                                                                  | `store`                               |
| Legal entity          | The dealer must say                         | Not in the files                                                 | `store.legal_entity`, empty for now   |
| Merchant account      | Merchant ID                                 | Can move to another store                                        | `merchant_account`, dated             |
| Bank account          | Account number                              | Files show only the last 4                                       | `bank_account`, dated                 |
| Customer              | Customer number                             | No number appears at two stores, so shared numbering is unproven | `receipt_row.customer`                |
| Repair order or deal  | Number, customer and event                  | `RO-9043` is on two customers' receipts                          | `receipt_row.document`                |
| Receipt               | Store and receipt number                    | Can be edited, as `A-1068` was                                   | `receipt_row`, read through `receipt` |
| Card                  | Not knowable from last 4                    | Four last-4 numbers are shared by different customers            | `last4`, never used alone             |
| Processor transaction | Transaction ID                              | Repeats across files                                             | `txn_row`, read through `txn`         |
| Settlement batch      | Batch ID                                    |                                                                  | `txn_row.batch_id`                    |
| Bank line             | Date, account, text, amount and copy number | The bank gives no ID                                             | `bank_row.line_key`                   |
| Dispute               | Charge and dispute number                   | No case number in the files                                      | `dispute_event`                       |
| Match                 | The pair, with its reason                   |                                                                  | `card_link`, `link_decision`          |
| Surcharge             | Belongs to the charge                       |                                                                  | `receipt_result.surcharge_cents`      |
| Term                  | Kind, store and start date                  |                                                                  | The rule tables                       |
| Exception             | Problem and records involved                | The amount may change                                            | `finding`, `finding_change`           |
| Explanation           | Belongs to an exception                     |                                                                  | `decision`                            |
| Correction            | Its own reference                           |                                                                  | `correction`, `correction_proof`      |
| Money between stores  | The event that caused it                    |                                                                  | `store_balance`                       |
| Source file           | Its contents, not its name                  |                                                                  | `import_file`                         |
| Accounting period     | Store and end date                          | Should be per legal entity                                       | `period_event`                        |

## Things that are easy to merge by mistake

- **Receipt, sale and charge.** `A-1043` is one sale, one receipt and two charges.
- **Store, merchant account and bank account.** `A-1048` was sold by A1, charged through B1 and deposited to C1.
- **Refund, void, chargeback and receipt edit.** Only the first and third move money.
- **Batch close, bank date and accounting date.** Each has its own cutoff.
- **Explaining and correcting.** Knowing why a customer was undercharged does not collect the money.

## What the comparison changed

| Gap in the first draft                            | Change                                                         |
| ------------------------------------------------- | -------------------------------------------------------------- |
| "Resolved" covered both explained and fixed       | `decision` is separate from `correction` and its proof         |
| No place for money between stores                 | `store_balance`, one row per cause                             |
| Short deposits were tied to one batch             | `funding` compares a group of batches with a group of deposits |
| Cleared problems left no trace                    | `finding_change` names the file that cleared them              |
| Closed periods could not be reopened              | `period_event` keeps both, with reasons                        |
| Published results could be edited                 | Refused by the database once a run is published                |
| `INSERT OR REPLACE` could rewrite history         | Refused by the database                                        |
| Files that disagree were settled by load order    | Conflict views keep the new file on hold                       |
| One charge could pay only one receipt             | `card_link` carries a share of the money                       |
| A partial refund looked like an underpayment      | Charged and refunded amounts are separate                      |
| Changing a rule lost the old one and its approver | Rules are only added                                           |

## Questions the data must answer a year later

"Tested" means the query was run on both sample weeks in a local D1 database.

| Question                                            | Status                                             |
| --------------------------------------------------- | -------------------------------------------------- |
| What did `A-1068` say in each file?                 | Tested                                             |
| What was unresolved for A1 before week 2 arrived?   | Tested                                             |
| Which batches made up the $22,038.45 deposit?       | Tested                                             |
| Why was `T-70124` tied to `A-1052`?                 | Tested                                             |
| What did C1 collect in surcharge?                   | Tested                                             |
| What did card processing cost each store by month?  | Tested                                             |
| Which bank lines belong to dispute `T-70005`?       | Tested                                             |
| What was in transit for each store?                 | Tested                                             |
| How was the $6,714.63 returned?                     | Debt tested; repayment waits for a real correction |
| When did batch `B-20261117-A1` arrive?              | Waiting on a bank file that shows it               |
| Did `B-2118` get its money back, and on which card? | Tables ready, no data yet                          |
| Was `T-70146` given to `A-1062` or `A-1063`?        | Tables ready, no data yet                          |
| Who closed each problem, on what evidence?          | Tables ready, no data yet                          |
| Which rules applied, and who approved them?         | Tables ready, no data yet                          |
| Which file and row did a number come from?          | Tables ready, not tested                           |

Not covered: proof that the surcharge was posted to the ledger. The schema stores the intended account only.
