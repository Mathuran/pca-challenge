# Card reconciliation

Finds card sales that were not paid correctly, and checks that the money reached the right bank account.

This is a prototype of the reconciliation rules, plus the [system design](design/DESIGN.md), [database schema](design/schema.sql) and [ontology](design/ONTOLOGY.md), with a [week 2 ontology](design/week2/ONTOLOGY.md) and [design](design/week2/DESIGN.md). The app itself is not built yet.

## Run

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
