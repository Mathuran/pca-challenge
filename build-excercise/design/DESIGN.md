# System design

How the card reconciliation app stores its data and works through a new set of files every week. The tables are in [schema.sql](schema.sql). The matching rules come from [the prototype](../prototypes). [ONTOLOGY.md](ONTOLOGY.md) explains the business concepts and how the schema was checked against them.

## The idea

Keep four things apart:

| Layer   | What it holds                                                                                 | Can it change?                                   |
| ------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Setup   | Stores, merchant accounts, bank accounts, and dated rules for fees, surcharge and batch close | Yes, by adding a new start date                  |
| Facts   | Every row of every file, as received                                                          | Never                                            |
| Results | Links, fundings, balances and findings                                                        | Recalculated on every run; frozen once published |
| People  | Decisions, corrections, closed periods                                                        | Only added to                                    |

Results can always be rebuilt from the other three. Nothing a person typed is lost when they are.

## Weekly flow

```mermaid
flowchart TD
  A[Upload files] --> B{Same contents as before?}
  B -- yes --> C[Tell the user, change nothing]
  B -- no --> D[Read and check every row]
  D -- problem --> E[Refuse the file and list the bad lines]
  D -- ok --> F[Save the file and its rows together]
  F --> X{Disagrees with a loaded file?}
  X -- yes --> Y[Hold it until a person decides]
  X -- no --> G[Run the matching rules]
  Y -- decided --> G
  G --> H[Check the totals]
  H -- fail --> I[Keep showing the last good run]
  H -- pass --> J[Publish the new run]
  J --> K[Show what opened, changed and cleared]
```

1. **Upload.** A file is identified by its contents (SHA-256), not its name.
2. **Read.** The column headings pick the reader. An unknown layout is refused, not guessed.
3. **Save.** The file record and all its rows go in with one D1 `batch()`, which is a single transaction. A bad row cancels the whole file. Rows are sent as one JSON value because D1 allows 100 bound values per query.
4. **Hold conflicts.** Four views list a receipt with differing lines, two files for the same dates that disagree, a transaction that changed, and a bank line that disappeared. A file in any of them stays on hold. The person says which file replaces which.
5. **Run.** The matching rules are plain TypeScript in `src/lib` with no database or React code. They take facts, rules and people's link decisions, and return results.
6. **Check.** A run is published only if the totals below hold.
7. **Publish.** Adding a row to `publication` switches every screen to the new run at once. The database then refuses any change to that run.

Several files from one week can be uploaded together and matched in one run.

## Rules every run must pass

- Every card receipt has exactly one result.
- Every processor transaction is linked or in a finding.
- Every bank line is used exactly once.
- Batches add up to their transactions.
- Processor net = received + missing + difference + not due yet.
- Charged = receipt + surcharge + difference, shown separately.
- The shares of a charge never add up to more than the charge.
- The proofs taken from one bank line never add up to more than the line.
- No active file has an open conflict.

## How a problem lives across weeks

A finding's key is its kind plus the records involved, not its amount. The same problem therefore keeps its key and its notes from week to week.

- **Explained is not corrected.** A `decision` records why a problem happened. A `correction` records the refund, payment or transfer that fixed it. `correction_proof` points to the processor or bank record that shows it happened.
- **Cleared problems keep a trail.** `finding_change` says which file cleared a problem and what it became. `C-3016` goes from "no charge found" to "settled late".
- **New evidence reopens a decision.** Each decision stores a hash of the evidence behind it. If the evidence changes, the finding opens again with the old note attached.
- **People can settle a tie.** A `link_decision` says a charge does or does not belong to a receipt, and later runs treat that as a fact.

## Money between stores

`store_balance` has one row for each cause and never nets them. For 11/12:

| Holder | Owes | Amount    | Cause                                       |
| ------ | ---- | --------- | ------------------------------------------- |
| C1     | B1   | $6,714.63 | B1's batch landed in C1's account           |
| B1     | A1   | $742.90   | `A-1048` was charged through B1             |
| A1     | C1   | $180.00   | `A-1052` was refunded through C1 (inferred) |

## Growth

The two sample weeks hold about 435 receipts and 375 transactions for three stores.

| Stage              | Approach                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Now                | One local D1 database. Rerun everything on each upload.                                                         |
| Years of weeks     | Start from the last closed period: its unresolved items plus everything newer. The earlier results stay frozen. |
| Many dealer groups | One D1 database per group, which keeps their data apart. A paid D1 database holds up to 10 GB.                  |
| Hosted             | Keep the original files in R2 and run matching from a queue, so a large upload does not hold up the page.       |

A change to a closed period does not alter what was reported. It appears as a new finding in the open period that refers back to the closed one.

## Screens

1. **Home:** what needs action, what to confirm, what is not due yet, and what changed since the last load.
2. **Finding:** the receipt, charge and deposit side by side, the source file and line, the next step, and a place to record a decision or correction.
3. **Bank:** each store's batches against deposits, and money owed between stores.
4. **Files:** what was loaded, what it covers, any gaps in dates, and a way to withdraw a mistake.
5. **Rules:** each store's settings with start dates and who confirmed them.

## Build order

1. Move the matching rules to TypeScript. The prototype's findings for both weeks are the expected answers.
2. Upload, save and run. Home and Finding screens. This meets the brief's minimum.
3. Week 2 on top, what changed, and the Bank screen. This meets the stretch goal.
4. Decisions, corrections and the Rules screen.
5. Closed periods, once there is a month to close.

## Known limits

- Bank lines have no ID. If two files each hold part of one day and both contain an identical real deposit, they are counted as one.
- A receipt number reused for a new sale would look like an edit. The rules should flag it when both the customer and the repair order change.
- A receipt split over several lines is held, not read. The sample files have none.
- Two people with the same last 4, amount, store and time cannot be told apart without a processor reference.
- The app runs on one machine without sign-in, so "who" is a typed name.
