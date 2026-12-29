"""Three ways to link processor transactions to receipts.

reference_only  trust the processor's reference column
details_only    ignore the reference; same store, card, amount and nearest time
cascade         reference first, then details, and refuse to guess on a tie
"""

from collections import defaultdict
from dataclasses import dataclass, field
from datetime import date, timedelta

from ledger import Ledger, Receipt, Txn

SURCHARGE_STORE = "C1"
SURCHARGE_FROM = date(2026, 11, 12)

NORMAL_LAG = (timedelta(0), timedelta(minutes=5))
WIDE_LAG = (timedelta(days=-1), timedelta(days=10))


@dataclass
class Links:
    paid: dict[str, list[tuple[Txn, str]]] = field(default_factory=lambda: defaultdict(list))
    ties: list[tuple[list[Receipt], list[Txn]]] = field(default_factory=list)
    orphans: list[Txn] = field(default_factory=list)


def surcharged(receipt: Receipt) -> int | None:
    applies = (receipt.store == SURCHARGE_STORE and receipt.card_kind == "CREDIT"
               and receipt.at.date() >= SURCHARGE_FROM)
    if not applies:
        return None
    amount = (abs(receipt.cents) * 103 + 50) // 100
    return amount if receipt.cents > 0 else -amount


def card_receipts(ledger: Ledger) -> list[Receipt]:
    return [r for r in ledger.receipts.values() if r.tender == "CARD"]


def fits(receipt: Receipt, txn: Txn, lag, *, any_store: bool = False) -> bool:
    return ((any_store or receipt.store == txn.store)
            and receipt.last4 == txn.last4
            and txn.gross in (receipt.cents, surcharged(receipt))
            and lag[0] <= txn.utc - receipt.utc <= lag[1])


def reference_only(ledger: Ledger) -> Links:
    links = Links()
    receipts = {r.id: r for r in card_receipts(ledger)}
    for txn in ledger.txns.values():
        if txn.ref in receipts:
            links.paid[txn.ref].append((txn, "reference"))
        else:
            links.orphans.append(txn)
    return links


def details_only(ledger: Ledger) -> Links:
    links = Links()
    free = {r.id: r for r in card_receipts(ledger)}
    for txn in sorted(ledger.txns.values(), key=lambda t: t.at):
        options = [r for r in free.values() if fits(r, txn, WIDE_LAG)]
        if options:
            best = min(options, key=lambda r: abs(txn.at - r.at))
            links.paid[best.id].append((txn, "details"))
            del free[best.id]
        else:
            links.orphans.append(txn)
    return links


def move_refunds(ledger: Ledger, links: Links) -> None:
    """A refund may reference the original sale while the store wrote its own refund receipt."""
    for key, linked in list(links.paid.items()):
        for txn, how in list(linked):
            if txn.gross >= 0 or ledger.receipts[key].cents < 0:
                continue
            found = [r for r in card_receipts(ledger) if r.cents < 0 and r.id not in links.paid
                     and fits(r, txn, WIDE_LAG)]
            if len(found) == 1:
                linked.remove((txn, how))
                links.paid[found[0].id].append((txn, "reference"))


def cascade(ledger: Ledger) -> Links:
    links = reference_only(ledger)
    move_refunds(ledger, links)
    # A reference to a receipt we do not hold, or to a cash sale, is a fact. Do not look for another.
    loose = [t for t in links.orphans if not t.ref]
    known = [t for t in links.orphans if t.ref]
    for lag, any_store, how in ((NORMAL_LAG, False, "details"),
                                (WIDE_LAG, False, "details, unusual delay"),
                                (NORMAL_LAG, True, "details, other store"),
                                (WIDE_LAG, True, "details, other store and unusual delay")):
        open_receipts = [r for r in card_receipts(ledger) if r.id not in links.paid]
        options = {t.id: [r for r in open_receipts if fits(r, t, lag, any_store=any_store)]
                   for t in loose}
        wanted = defaultdict(list)
        for txn in loose:
            for receipt in options[txn.id]:
                wanted[receipt.id].append(txn)
        for txn in list(loose):
            found = options[txn.id]
            if len(found) == 1 and len(wanted[found[0].id]) == 1:
                links.paid[found[0].id].append((txn, how))
                loose.remove(txn)
        # A tie is settled only by facts, so later and looser passes cannot break it.
        tied = [t for t in loose if options[t.id]]
        while tied:
            txns, receipts = [tied[0]], {}
            for txn in txns:
                for receipt in options[txn.id]:
                    receipts[receipt.id] = receipt
                    txns += [t for t in wanted[receipt.id] if t not in txns]
            links.ties.append((list(receipts.values()), txns))
            tied = [t for t in tied if t not in txns]
            loose = [t for t in loose if t not in txns]
    links.orphans = known + loose
    return links


STRATEGIES = {"reference_only": reference_only, "details_only": details_only, "cascade": cascade}
