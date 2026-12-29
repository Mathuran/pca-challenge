# Card reconciliation

Finds card sales that were not paid correctly, and checks that the money reached the right bank account.

The app loads weekly files and shows which card sales were not paid correctly, and whether each store's card batches reached the right bank account. Every problem comes with a next step and the file and line behind it. See also the [system design](design/DESIGN.md), [database schema](../migrations/0001_reconciliation.sql) and [ontology](design/ONTOLOGY.md).

## Run the app

Node and pnpm. The database is a local file, so no account is needed. From the repository root:

```bash
pnpm install
pnpm db:migrate
pnpm dev
```

Open http://localhost:3000, press **Load files** and choose all five files in `week1`. Then load the five files in `week2` on top. Each store page shows its deposits, the action list shows the bank problems, and **See what changed** on the overview shows what week 2 opened, changed and cleared.

Load each week's files together. The files in one upload count as one load, and changes are listed for each load.

## Run the prototype

Python 3.11 or later. Nothing to install.

```bash
cd prototypes
python3 run.py week1            # week 1 alone
python3 run.py week1 week2      # week 2 on top
python3 run.py --compare        # compare matching approaches
python3 run.py --cutoff         # test the daily batch cutoff
python3 -m unittest             # tests
```

## Decisions

- **Rebuild from every file.** Loading a week again, or out of order, gives the same answer. Older versions of a receipt are kept.
- **Match on the processor's reference first, then on store, last 4, amount and time.** If two receipts fit equally well, the app says so and does not pick one.
- **Last 4 digits do not identify a person.** Two receipts belong to the same person only if the customer number matches too. The processor file has no customer number, so a match made without a reference is marked as inferred when it needs an unusual delay or another store.
- **C1's 3% credit surcharge is a known rule.** Sales at exactly 3% count as paid correctly. The total is shown once, to confirm.
- **The daily batch closes at 8 PM, set per store.** The setting is checked against sales that did settle, not chosen to give the fewest exceptions, because that would also reward hiding real ones.
- **Every finding has a next step.**
- **Rules live in code, not in the database.** The database only stores rows and simple constraints. Matching rules are plain TypeScript, and their tests expect exactly the prototype's answers for both weeks.
- **Stores, services and screens are separate.** Only stores use the database. File reading and matching run on the server, and lint and the build fail if a screen imports them.
- **Deposits are matched by amount, not by date alone.** A deposit can pay up to three batches together. The due day is the next business day after the batch, skipping bank holidays. If no exact match exists, what arrived on the due day is compared with what was owed.
- **Missing means the bank file covers that day.** If no loaded bank file covers it, the app asks for the file.
- **Money one store owes another is listed by cause and never netted.**
- **Changes come from files, not from new rules.** Each load is compared with the files before it, using today's rules for both. A file is named as a cause if the change would not have happened without it, so one change can have two causes.
- **A file that disagrees with a loaded one is held.** A person picks which to use.

## Open questions

1. When a surcharged sale is refunded, should the customer get the 3% back? No file shows a case. Both amounts are accepted for now.
2. Is C1's surcharge intended, does it apply to every credit card, and which account is it booked to?
3. What time does each store's batch close? The files only narrow it down for B1.
4. Do the stores share one legal entity? If so, a sale settled at another store may need only an internal transfer.
5. Are C1's $500.00 and $75.00 deposit shortfalls holds, fees or errors?
6. Who rang up `T-70162` ($88.00, C1) and `T-70285` ($142.00, A1)? Neither has a receipt.
7. Do the stores share customer numbers? None appears at two stores, so a duplicate refund across stores could be missed.
8. Can one card swipe pay two repair orders?
9. Can the bank and processor exports include line, funding and dispute case numbers?
