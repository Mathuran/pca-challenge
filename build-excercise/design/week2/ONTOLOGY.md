# Week 2 ontology

Week 1 asks whether each sale was paid. Week 2 adds time: files arrive that close old problems, edit old records and open new ones. This page adds the concepts that needs. The [week 1 ontology](../ONTOLOGY.md) still holds.

## Concepts

| Concept        | Meaning                                                | What makes two the same    | Week 2 example                           |
| -------------- | ------------------------------------------------------ | -------------------------- | ---------------------------------------- |
| Load           | One set of files added together                        | The file contents          | The five week 2 files                    |
| Coverage       | How far each source has been reported, for each store  | Source and store           | Bank through 11/23, sales through 11/21  |
| Revision       | A later file saying something different about a record | The record and the file    | `A-1068` went from $534.00 to $354.00    |
| Expected money | Money that should move: a charge, a refund, a deposit  | The record that creates it | The deposit for A1's 11/12 batch         |
| Problem        | Something a person has to follow until it is settled   | The record it started from | Everything that happens to `A-1023`      |
| Finding        | What one run says about a problem                      | Run, kind and records      | "No charge found", later "sale reversed" |
| Closing        | Why a problem stopped needing work                     | Problem and run            | The money arrived                        |

A problem is the new idea. A finding's wording changes as files arrive, so notes and history cannot hang on it. `C-3016` is "no charge found" in week 1 and "settled late" in week 2: two findings, one problem.

## Four things can happen to a problem

| What changed              | Can it close the problem?        | Why                                                              |
| ------------------------- | -------------------------------- | ---------------------------------------------------------------- |
| Money moved               | Yes, if the match is certain     | The processor or bank shows it                                   |
| A match was inferred      | No. It goes to "confirm"         | The files suggest the money moved but do not prove it            |
| The store's books changed | No. It goes to "confirm"         | Editing or reversing a receipt collects nothing                  |
| A correction was proved   | Yes, as money                    | A processor or bank record shows the refund, payment or transfer |
| A person explained it     | Yes, but the amount stays listed | An explanation collects nothing                                  |

One exception closes as a void: a sale and its reversal with the same customer, card and day, and nothing at the processor. All of these must hold: both rows arrived in the same load, processor files cover the batch, and the sale was never published as open. Otherwise it goes to "confirm", so a backdated reversal cannot close a published shortfall.

A problem in "confirm" keeps its dollars at risk. The $180.00 on `A-1068` and the $640.00 on `A-1023` are not collected.

## Week 1 problems after week 2 is loaded

Week 1 alone has 15 problems that need action.

| Outcome                 | Count | Problems                                                                                            |
| ----------------------- | ----- | --------------------------------------------------------------------------------------------------- |
| Closed, money moved     | 4     | `A-1043` refunded, `C-3016` charged late, A1's 11/12 deposit arrived, `T-70005` chargeback reversed |
| Confirm, inferred match | 1     | `B-2049`: refund `T-70279` has no reference and came 6 days late                                    |
| Confirm, books changed  | 2     | `A-1068` receipt edited to match the processor ($180.00), `A-1023` reversed by `A-1083` ($640.00)   |
| Still needs action      | 8     | `A-1048`, `A-1062`/`A-1063`, `B-2034`, `B-2053`, `C-3053`, `T-70162`, B1 11/12, C1 11/09            |

`A-1043` closes with $12.27 still lost: the processor kept the fee. Its refund `T-70244` is netted in A1's 11/17 batch, which has not reached the bank, so that closing rests on the processor file alone. All seven "not due yet" items from week 1 arrived. Week 2 adds 6 problems that need action: `A-1114`, `B-2118`, `C-3091`, `T-70285`, A1's 11/17 deposit ($11,275.41) and C1's 11/19 deposit ($75.00 short).

Week 1's 4 "confirm" findings carry over: `A-1052`, `B-2056`/`B-2057` (two problems, one per customer), `T-70004` and the C1 surcharge.

## Two refunds, one card

`T-70124` (11/12, C1's merchant) and `T-70279` (11/18, B1's merchant) both refund $180.00 to card 6644 with no reference. The receipts are `A-1052` and `B-2049`, for different customers. `T-70124` came 3 minutes after `A-1052` and 3 minutes before `B-2049`, so the pairing used here is likely but inferred. Each problem names the other, and the $180.00 owed between A1 and C1 waits on the answer. A refund issued twice is not ruled out, because shared customer numbering between stores is unproven.

## Did the right money reach the bank?

For each store, processor net splits into exactly these parts. Both weeks tie to the cent.

| Store | Processor net | Own account | Wrong account | Short   | Over  | Missing    | Not due yet | Open disputes |
| ----- | ------------- | ----------- | ------------- | ------- | ----- | ---------- | ----------- | ------------- |
| A1    | $80,651.31    | $68,386.60  | $0.00         | $0.00   | $0.00 | $11,275.41 | $989.30     | $0.00         |
| B1    | $82,476.62    | $73,293.41  | $6,714.63     | $0.00   | $0.00 | $0.00      | $2,468.58   | $0.00         |
| C1    | $77,346.17    | $66,533.35  | $0.00         | $575.00 | $0.00 | $0.00      | $10,237.82  | $0.00         |

Over is shown apart so it cannot cancel a shortage. Chargebacks sit outside processor net, so open disputes have their own column: in week 1, B1's was $875.20. The split is by merchant ID, not by the store that made the sale: B1's row includes A1's `A-1048`, and C1's includes `A-1052`.

This covers card money only. It does not show that the sales behind the processor net are right; that is the receipt match. Counter deposits are compared with cash and check receipts separately.

## Easy to merge by mistake

- **Gone from the list and settled.** A finding can disappear because a receipt changed.
- **A file's date range and the days it covers.** The week 2 A1 file starts on 11/13 only because it re-sends one edited receipt.
- **A missing row and a deleted record.** A later file that leaves a receipt out does not remove it.
- **Not due and missing.** Which one applies depends on coverage, so it can change with no new fact about that sale.
- **Same kind of problem and same problem.** `B-2118` in week 2 is not `A-1043` again.

## What would make the controller trust week 2

| Check                                                     | Result on the sample files                 |
| --------------------------------------------------------- | ------------------------------------------ |
| Receipt numbers run on from week 1 with none skipped      | A-1001 to A-1148, B to B-2147, C to C-3139 |
| Processor transaction IDs run on with none skipped        | T-70001 to T-70375                         |
| Overlapping processor rows agree                          | 8 repeated, all identical                  |
| Every week 1 problem is accounted for                     | Table above                                |
| Each store's processor net ties to the bank parts         | Table above                                |
| Week 1's published answers can still be read as they were | Published runs cannot be changed           |

Numbering with no gaps is evidence that nothing was left out, not proof. The files do not say how numbers are issued.

## Questions for the dealer

1. Who changed `A-1068`, and what does the card slip say?
2. Why was `A-1023` reversed six days later under the same repair order? Was the work done?
3. Can the till export say when a row was changed and by whom? Today a change is seen only if a later file re-sends the row.
4. Which of `A-1052` and `B-2049` does each of `T-70124` and `T-70279` refund, and was either customer refunded twice?
