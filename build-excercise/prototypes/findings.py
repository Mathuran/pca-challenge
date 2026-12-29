"""Turn links into findings a controller can act on.

level: action   someone has to do something
       check    the files suggest an answer but do not prove it
       waiting  not due yet
       closed   was a problem, now resolved
"""

import re
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, timedelta
from itertools import combinations

from ledger import BankLine, Ledger, Receipt, Txn, dollars
from match import Links, card_receipts, surcharged
from steps import NEXT_STEPS

LEVELS = ["action", "check", "waiting", "closed"]

# Sales up to 6pm settle the same day and sales after 10pm settle the next day.
# `run.py --cutoff` shows the range the files allow for each store.
CUTOFF_HOURS = {"A1": 20, "B1": 20, "C1": 20}

SAME_REFUND_WINDOW = timedelta(days=14)


@dataclass(frozen=True)
class Finding:
    level: str
    kind: str
    subject: str
    store: str
    cents: int  # minus: the store is short; plus: it holds more than its records say
    detail: str
    customer: str = ""

    @property
    def next_step(self) -> str:
        return NEXT_STEPS[self.kind].format(customer=self.customer, amount=dollars(abs(self.cents)))


def is_bank_holiday(day: date) -> bool:
    """Federal Reserve holidays. A Sunday holiday moves to Monday; a Saturday one is not moved."""
    fixed = {(1, 1), (6, 19), (7, 4), (11, 11), (12, 25)}
    before = day - timedelta(days=1)
    if (day.month, day.day) in fixed:
        return True
    if day.weekday() == 0 and (before.month, before.day) in fixed:
        return True
    nth = (day.day + 6) // 7
    last = (day + timedelta(days=7)).month != day.month
    return ((day.weekday() == 0 and (day.month, nth) in {(1, 3), (2, 3), (9, 1), (10, 2)})
            or (day.weekday() == 0 and day.month == 5 and last)
            or (day.weekday() == 3 and (day.month, nth) == (11, 4)))


def expected_batch(receipt: Receipt) -> date:
    return receipt.at.date() + timedelta(days=receipt.at.hour >= CUTOFF_HOURS[receipt.store])


def expected_posting(batch: date) -> date:
    """Next business day. Weekend batches go out with Monday's."""
    while batch.weekday() >= 5:
        batch += timedelta(days=1)
    batch += timedelta(days=1)
    while batch.weekday() >= 5 or is_bank_holiday(batch):
        batch += timedelta(days=1)
    return batch


def expected_fee(txn: Txn) -> int:
    return 0 if txn.kind == "REFUND" else (txn.gross * 29 + 500) // 1000 + 30


def typing_hint(booked: int, charged: int) -> str:
    a, b = str(abs(booked)), str(abs(charged))
    if sorted(a) == sorted(b):
        return "; same digits in a different order, so probably a typing error"
    if len(a) == len(b) and sum(x != y for x, y in zip(a, b)) == 1:
        return "; one digit differs, so possibly a typing error"
    return ""


def amount_findings(receipt: Receipt, txns: list[Txn], add) -> None:
    with_fee = surcharged(receipt)
    total = sum(t.gross for t in txns)
    refunded = sum(t.gross for t in txns if t.gross < 0) if receipt.cents > 0 else 0
    if total in (receipt.cents, with_fee):
        target = total
    else:
        target = with_fee or receipt.cents
    ids = ", ".join(t.id for t in txns)
    full = [t for t in txns if t.gross in (receipt.cents, with_fee)]
    if len(full) > 1 and receipt.cents < 0:
        add("action", "refunded twice", total - target, f"{ids}. Confirm, then recover one")
    elif len(full) > 1 and total != target:
        add("action", "appears charged twice", total - target, f"{ids}. Confirm, then refund one")
    elif len(full) > 1:
        lost = sum(t.fee for t in full[1:])
        add("closed", "charged twice, refunded", -lost,
            f"{ids}. The {dollars(lost)} fee was not returned")
    elif refunded and total - refunded in (receipt.cents, with_fee):
        add("check", "refund with no receipt", refunded,
            f"{ids}. Charged in full, then {dollars(-refunded)} refunded; no refund receipt found")
    elif total != target:
        note = f"receipt {dollars(receipt.cents)}, processor {dollars(total)} ({ids})"
        if with_fee:
            note += f"; {dollars(with_fee)} expected with the 3% surcharge"
        note += typing_hint(receipt.cents, total)
        if receipt.cents < 0:
            kind = "refunded too much" if total < target else "refunded too little"
        else:
            kind = "underpaid" if total < target else "overcharged"
        add("action", kind, total - target, note)


def linked_findings(receipt: Receipt, linked: list[tuple[Txn, str]]) -> list[Finding]:
    out = []

    def add(level, kind, amount, detail):
        out.append(Finding(level, kind, receipt.id, receipt.store, amount, detail, receipt.customer))

    txns = [t for t, _ in linked]
    amount_findings(receipt, txns, add)
    split = len(txns) > 1 and all(0 < t.gross < receipt.cents for t in txns)
    for txn, how in linked:
        inferred = how not in ("reference", "details")
        basis = f" Inferred: {txn.id} has no reference; matched on {how}." if inferred else ""
        if txn.store != receipt.store:
            add("check" if inferred else "action", "settled at the wrong store", -txn.net,
                f"{txn.id} went through {txn.store}; move {dollars(abs(txn.net))} between stores.{basis}")
        elif inferred:
            add("check", "matched by inference", txn.gross, basis.strip())
        if txn.last4 != receipt.last4 and not split:
            refund = txn.gross < 0
            add("action" if refund else "check",
                "refund went to another card" if refund else "different card number", txn.gross,
                f"receipt says {receipt.last4}, {txn.id} says {txn.last4}")
    late = txns[0].batch_date - expected_batch(receipt)
    if late.days > 0:
        add("closed", "settled late", 0, f"{txns[0].id}, {late.days} days after expected")
    return out


def void_findings(open_receipts: list[Receipt]) -> tuple[list[Finding], set[str]]:
    out, used = [], set()
    for sale in open_receipts:
        for undo in open_receipts:
            if (sale.cents <= 0 or undo.cents != -sale.cents or undo.at < sale.at
                    or (sale.store, sale.last4) != (undo.store, undo.last4)
                    or used & {sale.id, undo.id}):
                continue
            used |= {sale.id, undo.id}
            detail = "no charge or refund found at the processor"
            if sale.customer == undo.customer:
                level = "closed" if sale.at.date() == undo.at.date() else "check"
                kind = "sale reversed in the books"
            else:
                level, kind = "check", "sale and refund, different customers"
                detail += f"; customers {sale.customer} and {undo.customer} share last 4 {sale.last4}"
            out.append(Finding(level, kind, f"{sale.id}, {undo.id}", sale.store, -sale.cents,
                               detail, sale.customer))
    return out, used


def unlinked_findings(ledger: Ledger, open_receipts: list[Receipt]) -> list[Finding]:
    out, no_batch = [], defaultdict(list)
    for receipt in open_receipts:
        due = expected_batch(receipt)
        if due > ledger.batches_through:
            out.append(Finding("waiting", "not settled yet", receipt.id, receipt.store,
                               -receipt.cents, f"due in the {due} batch, not loaded yet"))
        elif not ledger.has_batch(receipt.store, due):
            no_batch[receipt.store, due].append(receipt)
        else:
            kind = "no charge found" if receipt.cents > 0 else "no refund found"
            out.append(Finding("action", kind, receipt.id, receipt.store, -receipt.cents,
                               f"rung up {receipt.at:%m/%d %H:%M}, card {receipt.last4}; "
                               f"processor files loaded through {ledger.batches_through}",
                               receipt.customer))
    out += [Finding("action", "batch missing from the file", f"{store} batch {day}", store,
                    -sum(r.cents for r in group), ", ".join(r.id for r in group))
            for (store, day), group in no_batch.items()]
    return out


def search_note(ledger: Ledger, txn: Txn) -> str:
    """What was looked for, so a person can judge whether the match was simply missed."""
    receipts = [r for history in ledger.versions.values() for r in history]
    amount = [r.id for r in receipts if r.cents == txn.gross]
    card = [r.id for r in receipts if r.last4 == txn.last4]
    near = [r.id for r in receipts if r.store == txn.store
            and abs(r.utc - txn.utc) <= timedelta(minutes=15)]
    numbers = sorted({int(r.id.split("-")[1]) for r in receipts if r.store == txn.store})
    gaps = numbers[-1] - numbers[0] + 1 - len(numbers)
    return (f"same amount: {', '.join(amount) or 'none'}; same last 4: {', '.join(card) or 'none'}; "
            f"receipts within 15 min: {', '.join(near) or 'none'}; skipped receipt numbers: {gaps}")


def orphan_finding(ledger: Ledger, txn: Txn) -> Finding:
    booked = ledger.receipts.get(txn.ref)
    where = f"card {txn.last4} on {txn.at:%m/%d %H:%M}, reference {txn.ref or 'blank'}"
    if booked:
        return Finding("action", f"card money on a {booked.tender.lower()} receipt", txn.id, txn.store,
                       txn.gross, f"{where}, booked as {dollars(booked.cents)} {booked.tender}")
    prefix = txn.store[0]
    number = re.fullmatch(rf"{prefix}-(\d+)", txn.ref)
    first = min(int(r.id.split("-")[1]) for r in ledger.receipts.values() if r.store == txn.store)
    if number and int(number[1]) < first:
        return Finding("check", "receipt is older than the files", txn.id, txn.store, txn.gross, where)
    return Finding("action", "no receipt", txn.id, txn.store, txn.gross,
                   f"{where}. {search_note(ledger, txn)}")


def repeated_refunds(ledger: Ledger, links: Links) -> list[Finding]:
    """Last 4 digits repeat between people, so the customer has to match as well."""
    receipt_of = {t.id: ledger.receipts[key] for key, linked in links.paid.items() for t, _ in linked}
    refunds = sorted((t for t in ledger.txns.values() if t.gross < 0), key=lambda t: t.utc)
    return [Finding("check", "same refund paid twice?", f"{a.id}, {b.id}", b.store, b.gross,
                    f"both refund {dollars(-b.gross)} to card {b.last4}, "
                    f"on {a.at:%m/%d} at {a.store} and {b.at:%m/%d} at {b.store}",
                    receipt_of[b.id].customer)
            for a, b in combinations(refunds, 2)
            if (a.last4, a.gross) == (b.last4, b.gross) and b.utc - a.utc <= SAME_REFUND_WINDOW
            and a.id in receipt_of and b.id in receipt_of
            and receipt_of[a.id].id != receipt_of[b.id].id
            and receipt_of[a.id].customer == receipt_of[b.id].customer]


def surcharge_finding(ledger: Ledger, links: Links) -> list[Finding]:
    count = extra = 0
    skipped = []
    for receipt in card_receipts(ledger):
        with_fee = surcharged(receipt)
        if with_fee is None or receipt.id not in links.paid:
            continue
        if sum(t.gross for t, _ in links.paid[receipt.id]) == with_fee:
            count, extra = count + 1, extra + with_fee - receipt.cents
        elif receipt.cents > 0:
            skipped.append(receipt.id)
    if not count:
        return []
    return [Finding("check", "surcharge not on the receipts", f"{count} credit sales", "C1", extra,
                    f"3% added since 11/12; where is it booked? Not at 3%: {', '.join(skipped) or 'none'}")]


def card_findings(ledger: Ledger, links: Links) -> list[Finding]:
    out = []
    in_tie = {r.id for receipts, _ in links.ties for r in receipts}
    open_receipts = []
    for receipt in card_receipts(ledger):
        if links.paid.get(receipt.id):
            out += linked_findings(receipt, links.paid[receipt.id])
        elif receipt.id not in in_tie:
            open_receipts.append(receipt)
    voids, used = void_findings(open_receipts)
    out += voids + unlinked_findings(ledger, [r for r in open_receipts if r.id not in used])

    for receipts, txns in links.ties:
        short = sum(t.gross for t in txns) - sum(r.cents for r in receipts)
        customers = sorted({r.customer for r in receipts})
        same = len(customers) == 1
        out.append(Finding("action" if short else "check",
                           "one of these, same customer" if same else "one of these, different customers",
                           ", ".join(r.id for r in receipts), receipts[0].store, short,
                           f"{len(receipts)} receipts of {dollars(receipts[0].cents)} on card "
                           f"{receipts[0].last4}, {len(txns)} at the processor "
                           f"({', '.join(t.id for t in txns)} at {txns[0].store}); "
                           f"customer {', '.join(customers)}", " and ".join(customers)))
    out += [orphan_finding(ledger, txn) for txn in links.orphans]
    out += repeated_refunds(ledger, links) + surcharge_finding(ledger, links)

    for key, history in ledger.versions.items():
        if len(history) > 1:
            old, new = history[-2:]
            out.append(Finding("check", "receipt changed after the fact", key, new.store,
                               new.cents - old.cents, f"{dollars(old.cents)} became "
                               f"{dollars(new.cents)}; confirm who changed it and why"))
    out += [Finding("action", "wrong fee", t.id, t.store, expected_fee(t) - t.fee,
                    f"charged {dollars(t.fee)}, 2.9% + $0.30 is {dollars(expected_fee(t))}")
            for t in ledger.txns.values() if t.fee != expected_fee(t)]
    return out


def batch_findings(store: str, ledger: Ledger, links: Links, lines: list[BankLine]) -> list[Finding]:
    out, late_days = [], []
    owner = {s.account: s.code for s in ledger.stores.values()}
    foreign = {t.id: ledger.receipts[key].store for key, linked in links.paid.items()
               for t, _ in linked if t.store != ledger.receipts[key].store}
    owed: dict[date, int] = defaultdict(int)
    for txn in ledger.txns.values():
        if txn.store == store:
            owed[txn.batch_date] += txn.net

    def wrong_account(line: BankLine, days, amount: int) -> None:
        if owner[line.account] == store:
            return
        others = [f"{dollars(t.net)} of it ({t.id}) belongs to {foreign[t.id]}"
                  for t in ledger.txns.values()
                  if t.store == store and t.batch_date in days and t.id in foreign]
        out.append(Finding("action", "deposited to the wrong account",
                           f"{store} batch {', '.join(map(str, days))}", store, -amount,
                           "; ".join([f"{line.posted} into {line.account}, "
                                      f"which is {owner[line.account]}'s", *others])))

    for size in (1, 2, 3):
        for line in list(lines):
            days = sorted(d for d in owed if expected_posting(d) <= line.posted)
            hit = next((c for c in combinations(days, size)
                        if sum(owed[d] for d in c) == line.cents), None)
            if not hit:
                continue
            lines.remove(line)
            wrong_account(line, hit, line.cents)
            for day in hit:
                due = expected_posting(day)
                if line.posted > due:
                    late_days.append((line.posted - due).days)
                    out.append(Finding("closed", "deposited late", f"{store} batch {day}", store, 0,
                                       f"{dollars(owed[day])} due {due}, arrived {line.posted}"))
                del owed[day]

    by_due = defaultdict(list)
    for day in sorted(owed):
        by_due[expected_posting(day)].append(day)
    for due, days in by_due.items():
        amount = sum(owed[d] for d in days)
        name = f"{store} batch {', '.join(map(str, days))}"
        found = [b for b in lines if b.posted == due]
        if found:
            for line in found:
                lines.remove(line)
                wrong_account(line, days, line.cents)
            paid = sum(b.cents for b in found)
            out.append(Finding("action", "deposit does not equal batch", name, store, paid - amount,
                               f"processor {dollars(amount)}, bank {dollars(paid)} on {due}"))
        elif due > ledger.bank_through:
            out.append(Finding("waiting", "deposit not due yet", name, store, -amount,
                               f"due {due}, bank file ends {ledger.bank_through}"))
        else:
            detail = f"due {due}, bank file ends {ledger.bank_through}"
            if late_days:
                detail += f"; another {store} batch came {max(late_days)} days late"
            out.append(Finding("action", "deposit missing", name, store, -amount, detail))
    return out + [Finding("action", "deposit with no batch", str(b.posted), store, b.cents, b.text)
                  for b in lines]


def chargeback_findings(ledger: Ledger, lines: list[BankLine]) -> list[Finding]:
    out, disputes = [], defaultdict(list)
    owner = {s.account: s.code for s in ledger.stores.values()}
    merchant = {s.merchant_id: s.code for s in ledger.stores.values()}
    for line in lines:
        disputes[line.text.split()[-2]].append(line)
    for txn_id, group in disputes.items():
        store = merchant[group[0].text.split()[-1]]
        total = sum(b.cents for b in group)
        steps = ", ".join(f"{dollars(b.cents)} on {b.posted} in {b.account}" for b in group)
        out.append(Finding("action" if total else "closed",
                           "chargeback open" if total else "chargeback won back",
                           txn_id, store, total, steps))
        out += [Finding("action", "chargeback in the wrong account", txn_id, store, -b.cents,
                        f"{dollars(b.cents)} on {b.posted} in {b.account}, which is {owner[b.account]}'s")
                for b in group if owner[b.account] != store]
    return out


def counter_findings(ledger: Ledger, lines: list[BankLine]) -> list[Finding]:
    out = []
    owner = {s.account: s.code for s in ledger.stores.values()}
    till: dict[tuple[str, date], int] = defaultdict(int)
    for receipt in ledger.receipts.values():
        if receipt.tender != "CARD":
            till[receipt.store, receipt.at.date()] += receipt.cents
    for (store, day), amount in sorted(till.items()):
        account, due = ledger.stores[store].account, expected_posting(day)
        line = next((b for b in lines if (b.account, b.posted, b.cents) == (account, due, amount)), None)
        if line:
            lines.remove(line)
        elif due > ledger.bank_through:
            out.append(Finding("waiting", "cash and checks not due yet", f"{store} {day}", store,
                               -amount, f"due {due}"))
        else:
            out.append(Finding("action", "cash and checks do not tie", f"{store} {day}", store,
                               -amount, f"no deposit of {dollars(amount)} on {due}"))
    return out + [Finding("action", "counter deposit with no receipts", str(b.posted),
                          owner[b.account], b.cents, b.account) for b in lines]


def bank_findings(ledger: Ledger, links: Links) -> list[Finding]:
    out, counter, disputes = [], [], []
    owner = {s.account: s.code for s in ledger.stores.values()}
    merchant = {s.merchant_id: s.code for s in ledger.stores.values()}
    deposits: dict[str, list[BankLine]] = {code: [] for code in ledger.stores}
    for line in ledger.bank:
        if line.text.startswith("CARD SETTLEMENT "):
            deposits[merchant[line.text.split()[-1]]].append(line)
        elif line.text == "COUNTER DEPOSIT":
            counter.append(line)
        elif line.text.startswith("CHARGEBACK "):
            disputes.append(line)
        else:
            out.append(Finding("check", "unrecognised bank line", line.text,
                               owner[line.account], line.cents, str(line.posted)))
    for store, lines in deposits.items():
        out += batch_findings(store, ledger, links, lines)
    return out + chargeback_findings(ledger, disputes) + counter_findings(ledger, counter)
