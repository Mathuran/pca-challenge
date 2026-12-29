# User stories and requirements

Draft. The source is [the brief](../BRIEF.md). Expected results come from [the prototype](../prototypes), and how to build it is in [the design](DESIGN.md).

## User

The dealer group's controller. They are responsible for three stores, get new files every week, and don't trust their card numbers. They know accounting and do not want to read matching logic to act on a result.

> As the controller, I want to load each week's files and see which card sales were not paid correctly, why, and what to do next, so that I can recover the money and trust the numbers.

## Screens

The app opens calm and gets more detailed as the controller asks for it: overview, then action list, then store, then item.

## Trust requirements

These apply to every story.

- **Traceable.** Every number leads back to a file and line.
- **Honest about doubt.** A guess is labelled as inferred. A tie is shown as "one of these two".
- **Not due is not missing.** Money still in transit is listed apart from problems.
- **Repeatable.** The same files give the same answer in any load order. Loading a file twice changes nothing.
- **All or nothing.** A bad file is refused with its bad lines, and the last good results stay on screen.
- **Complete.** Every card receipt, processor transaction and bank line is accounted for.

## Stories

All stories are in version 1. They are built in this order, and the app works after each group.

### Overview: the first screen

**0. See how the company is doing.** As the controller, I want a calm summary before any list of problems, so that I know the state of the group at a glance.

- Shows the period loaded, card sales for the period, and how much is paid correctly, needs action, needs confirmation or is not due yet.
- One line per store with the same figures, leading to that store.
- Red is kept for things that need action. Not due and resolved are quiet.
- Leads to the action list.
- Shows what is missing from the picture, such as a store with no file for a date.

### Must: the brief's minimum

**1. Load a week of files.** As the controller, I want to upload cashiering, processor and bank files together, so that I don't prepare them by hand.

- Accepts both cashiering layouts (A1/B1 and C1).
- Recognises a file by its contents, not its name.
- Shows what was loaded: kind, store, date range and row count.
- A repeated line inside a file is counted once and reported (`A-1004`, `C-3026`).

**2. See what needs action.** As the controller, I want a list of card sales that were not paid correctly, largest first, so that I know where the money is.

- Groups: action needed, confirm with the store, not due yet, resolved.
- Each item shows store, receipt or transaction, problem, amount with its direction, and next step.
- Filter by store.
- Each store has its own page with its card sales, deposits and open items.
- Week 1 gives 11 action items, 4 to confirm, 1 not due and 1 resolved.

**3. Check one item.** As the controller, I want to see the records behind a problem, so that I can verify it before calling a customer or a store.

- Receipt, processor transaction and deposit side by side, with file and line.
- States why they were or were not matched.

### Should: the brief's stretch goal

**4. Load the next week on top.** As the controller, I want week 2 added to week 1, so that open problems are updated instead of repeated.

- Shows what opened, changed and cleared, and which file caused it.
- `C-3016` clears as settled late. `A-1043` clears as refunded, with the $12.27 fee not returned.
- An edited receipt is reported with both values (`A-1068`, $534.00 to $354.00).

**5. Check the money reached the bank.** As the controller, I want each store's batches compared with its deposits, so that I find money that is missing, short or in the wrong account.

- States per batch: received, late, short, wrong account, missing, not due.
- Shows money one store owes another, one line per cause, never netted.
- Disputes show the withdrawal and whether it was returned.

### Then: beyond the brief

**6. Record what I did.** Add a note, assign or mark an item explained. It survives later loads, and the item reopens if its evidence changes.

**7. See the weekly summary.** Money at risk by store and by problem type, with a CSV export to send to store managers.

**8. Confirm the assumptions.** See and change the batch close time, fee rate and surcharge for each store.

## Out of scope

- Sign-in, roles and hosting. It runs on one machine.
- Posting to the accounting ledger.
- Contacting customers, stores or the processor.
- Editing data from the files.
- Closing accounting periods.

## Constraints

- Two hours, per the brief. Everything is in scope, so the build order decides what is left if time runs out.
- App with a database, backend and frontend: TanStack Start and a local D1 database.
- Hand in the code, run instructions, AI transcripts and a short list of decisions.

## Done

A controller can clone the repo, start the app, load week 1 and then week 2, and act on every item without asking us what it means.
