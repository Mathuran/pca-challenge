# Week 2 design

How week 2 loads on top of week 1 without losing or quietly changing an answer. It extends the [system design](../DESIGN.md). Concepts are in [ONTOLOGY.md](ONTOLOGY.md).

## Load

```mermaid
flowchart TD
  A[Upload week 2] --> B[Read, check and save each file]
  B --> C{Conflicts with week 1?}
  C -- yes --> D[Hold the file until a person decides]
  C -- no --> E[Match every file loaded so far]
  D -- decided --> E
  E --> F[Attach each finding to its problem]
  F --> G{Totals and problem count tie?}
  G -- no --> H[Keep showing week 1]
  G -- yes --> I[Publish and show what changed]
```

Matching still reruns over every file, so load order cannot change an answer. Only the history of what was reported depends on order.

## Problems

A problem is created the first time a run reports on a record, and is never deleted.

- **Anchor.** The record it started from: a receipt, a transaction with no receipt, a batch, a till day, a dispute or a store rule. A sale and its reversal by one customer stay on the sale's problem, so "`A-1023` reversed by `A-1083`" stays on `A-1023`. A sale and refund for different customers, such as `B-2056`/`B-2057`, are two problems that name each other, so closing one does not clear the other. A tie such as `A-1062`/`A-1063` is one problem, and its title shows both receipts.
- **State.** Each run gives every problem one state: `open`, `confirm`, `waiting` or `closed`. The most serious of its findings wins, in the order `open`, `confirm`, `waiting`, `closed`, so `B-2049` stays in `confirm` although it also reads "settled late". The state carries the dollars at risk.
- **Closing.** `closed_by` is `money`, `void` or `person`, with no value for a book change. A correction with `correction_proof` closes as `money`: that is how `A-1048` and B1's $6,714.63 finish. A `person` closing with no proof stays listed with its amount.
- **Notes.** Decisions and corrections belong to the problem, not to a finding's wording. New evidence reopens an explanation as before.

The C1 surcharge is anchored on the store's rule, so "18 credit sales" becoming "56 credit sales" stays one problem.

## Rules added for every run

- Every problem in the last published run has a state in this one.
- A card problem closes as money only when its links are by reference or exact details, not inferred.
- A bank problem closes as money only when the account and exact cents match and there is one candidate batch and line (`funding.sole_match`). Otherwise it is `confirm`.
- A receipt that changed between files in amount, tender, card, customer, posted time or document stays in `open` or `confirm` until a person closes it. Without this, `A-1068` would now match `T-70164` by reference and close as money.
- A void closes only on the conditions in the ontology.
- For each store, processor net = own account + wrong account + short - over + missing + not due.
- Money totals are summed from links and fundings, not from problems. `A-1048`'s $742.90 is also inside B1's $6,714.63.

## Coverage

`run_coverage` records, for each run, how far each source had been reported for each store. "Not due yet" is then explainable a year later: the screen can say the bank file ended on 11/16. Coverage is the latest date seen, never the earliest, because a later file may re-send a single old row.

A row dated on or before the previous coverage is marked as arriving late. In week 2 that is `A-1068`.

## Schema changes

| Change                                       | Reason                                           |
| -------------------------------------------- | ------------------------------------------------ |
| New `problem`                                | Identity that survives new wording               |
| New `problem_state`, per run                 | State, dollars, how it closed and what caused it |
| `funding.sole_match`                         | Bank lines carry no batch ID                     |
| New `run_coverage`                           | Says what each run could see                     |
| `finding.problem_id`                         | Each finding belongs to a problem                |
| `decision` and `correction` use `problem_id` | Notes are no longer orphaned when a kind changes |
| `finding_change` removed                     | Comparing two runs' `problem_state` replaces it  |

"What changed" is the difference between this run's states and the last published run's: new, closed by money, moved to confirm, waiting that became open, amount changed, still open and its age in loads.

## Screens

- **Since the last load,** in this order: books changed (confirm these first), new, still open, closed with how.
- **Coverage line** on every screen: sales, processor and bank dates for each store.
- **Problem:** its history by load, with what the receipt said in each file.
- **Bank:** the per-store split of processor net, with each part opening to its batches and deposit lines.

## Build order

1. Move matching to TypeScript with both weeks' findings as expected answers.
2. Load, coverage, problems and "since the last load", with the 15 week 1 problems as a test.
3. The bank split.

## Not covered

- The till export has no change log. An edit made before the first load, or never re-sent, cannot be seen.
- Splitting one problem into two after a person rules out a match is manual.
- The prototype does not build problems yet. The week 2 outcomes in the ontology were worked out from its findings.
