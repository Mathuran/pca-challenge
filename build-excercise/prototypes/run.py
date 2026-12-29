"""Reconcile the weeks given, in any order.

python3 run.py week1
python3 run.py week1 week2
python3 run.py --compare     compare the three matching approaches
python3 run.py --cutoff      test the daily batch cutoff for each store
"""

import sys
from datetime import timedelta

import findings as rules
from findings import LEVELS, bank_findings, card_findings
from ledger import dollars, load, without_references
from match import STRATEGIES, card_receipts, cascade

TITLES = {"action": "ACTION NEEDED", "check": "CONFIRM WITH THE STORE",
          "waiting": "NOT DUE YET", "closed": "RESOLVED OR EXPLAINED"}


def show(findings) -> None:
    for level in LEVELS:
        group = [f for f in findings if f.level == level]
        if not group:
            continue
        print(f"\n  {TITLES[level]} ({len(group)})")
        for f in sorted(group, key=lambda f: -abs(f.cents)):
            print(f"    {f.store}  {f.subject:<20} {f.kind:<34} {dollars(f.cents):>12}  {f.detail}")
            if level in ("action", "check"):
                print(f"        next: {f.next_step}")


def report(weeks: list[str]) -> None:
    ledger = load(weeks)
    links = cascade(ledger)
    print(f"=== {' + '.join(sorted(set(weeks)))} ===")
    print(f"{len(ledger.receipts)} receipts ({len(card_receipts(ledger))} card), "
          f"{len(ledger.txns)} processor transactions, {len(ledger.bank)} bank lines")
    for note in ledger.notes:
        print(f"  {note}")
    print("\nAmounts: minus is money the store is short, plus is money it holds above its records")
    print("\nCARD SALES")
    show(card_findings(ledger, links))
    print("\nBANK")
    show(bank_findings(ledger, links))


def compare() -> None:
    ledger = load(["week1", "week2"])
    receipts = card_receipts(ledger)
    print(f"{'approach':<16}{'receipts linked':>16}{'unlinked':>10}{'loose txns':>12}{'ties':>6}"
          f"{'against reference':>19}")
    for name, strategy in STRATEGIES.items():
        links = strategy(ledger)
        against = sum(1 for key, linked in links.paid.items() for t, _ in linked
                      if t.ref and t.ref != key)
        print(f"{name:<16}{len(links.paid):>16}{len(receipts) - len(links.paid):>10}"
              f"{len(links.orphans):>12}{len(links.ties):>6}{against:>19}")

    known = [t for t in ledger.txns.values() if t.ref in ledger.receipts]
    right = wrong = 0
    missed = []
    for txn in known:
        links = cascade(without_references(ledger, {txn.id}))
        found = next((k for k, linked in links.paid.items() if txn.id in {t.id for t, _ in linked}), None)
        right += found == txn.ref
        wrong += found not in (None, txn.ref)
        if found is None:
            missed.append(f"{txn.id}->{txn.ref}")
    print(f"\nHide one known reference at a time ({len(known)} trials), then match on details:")
    print(f"  right {right}, wrong {wrong}, left for a person {len(missed)}: {', '.join(missed)}")


def cutoff_range(ledger, links, store: str):
    """Latest sale that settled the same day and earliest that settled the next day."""
    same, following = [], []
    for receipt in card_receipts(ledger):
        for txn, _ in links.paid.get(receipt.id, []):
            if receipt.store == txn.store == store and txn.utc - receipt.utc <= timedelta(minutes=10):
                days = (txn.batch_date - receipt.at.date()).days
                (following if days else same).append((receipt.at.time(), receipt.id))
    return max(same, default=None), min(following, default=None)


def cutoff() -> None:
    ledger = load(["week1", "week2"])
    links = cascade(ledger)
    for store in ledger.stores:
        latest, earliest = cutoff_range(ledger, links, store)
        after = f"{earliest[0]:%H:%M} ({earliest[1]})" if earliest else "no late sale to test"
        print(f"{store}: after {latest[0]:%H:%M} ({latest[1]}), before {after}; "
              f"set to {rules.CUTOFF_HOURS[store]}:00")
    print("\nUnsettled receipts at each cutoff, both weeks")
    chosen = dict(rules.CUTOFF_HOURS)
    try:
        for hour in range(16, 25):
            rules.CUTOFF_HOURS = dict.fromkeys(chosen, hour)
            found = card_findings(ledger, links)
            for level in ("action", "waiting"):
                ids = [f.subject for f in found if f.level == level
                       and f.kind in ("no charge found", "no refund found", "not settled yet")]
                print(f"  {hour}:00  {level:<8}{len(ids)}  {', '.join(ids)}")
    finally:
        rules.CUTOFF_HOURS = chosen


if __name__ == "__main__":
    if sys.argv[1:] == ["--cutoff"]:
        cutoff()
    elif sys.argv[1:] == ["--compare"]:
        compare()
    else:
        report(sys.argv[1:] or ["week1", "week2"])
