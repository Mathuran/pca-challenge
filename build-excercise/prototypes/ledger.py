"""Read the weekly files into one ledger.

Nothing is overwritten. The ledger is rebuilt from every file loaded so far, so
loading a file twice, or loading weeks out of order, gives the same answer.
Money is integer cents throughout.
"""

import csv
import re
from collections import Counter
from dataclasses import dataclass, field, replace
from datetime import UTC, date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent

# stores.csv gives cities, not time zones. El Paso is on Mountain time.
TIME_ZONES = {
    "A1": ZoneInfo("America/Chicago"),
    "B1": ZoneInfo("America/Chicago"),
    "C1": ZoneInfo("America/Denver"),
}

STANDARD = ["receipt_id", "store_code", "posted_at", "customer_ref", "tender",
            "card_last4", "amount", "source_doc"]
C1_LAYOUT = ["Receipt No", "Date", "Time", "Cust #", "Pay Type", "Last 4", "Amount", "RO/Deal"]


@dataclass(frozen=True)
class Store:
    code: str
    merchant_id: str
    account: str


@dataclass(frozen=True)
class Receipt:
    id: str
    store: str
    at: datetime  # store local time
    customer: str
    tender: str  # CARD, CASH or CHECK
    card_kind: str  # CREDIT, DEBIT or "" when the store does not say
    last4: str
    cents: int
    doc: str
    source: str = field(compare=False)

    @property
    def utc(self) -> datetime:
        return to_utc(self.at, self.store)


@dataclass(frozen=True)
class Txn:
    id: str
    batch: str
    store: str
    last4: str
    at: datetime  # store local time
    kind: str
    gross: int
    fee: int
    net: int
    ref: str
    source: str = field(compare=False)

    @property
    def batch_date(self) -> date:
        return datetime.strptime(self.batch.split("-")[1], "%Y%m%d").date()

    @property
    def utc(self) -> datetime:
        return to_utc(self.at, self.store)


@dataclass(frozen=True)
class BankLine:
    posted: date
    account: str
    text: str
    cents: int
    copy: int  # tells apart identical lines that are both real


@dataclass
class Ledger:
    stores: dict[str, Store]
    versions: dict[str, list[Receipt]]
    txns: dict[str, Txn]
    bank: list[BankLine]
    notes: list[str]

    @property
    def receipts(self) -> dict[str, Receipt]:
        return {key: history[-1] for key, history in self.versions.items()}

    @property
    def account_owner(self) -> dict[str, str]:
        return {s.account: s.code for s in self.stores.values()}

    @property
    def merchant_owner(self) -> dict[str, str]:
        return {s.merchant_id: s.code for s in self.stores.values()}

    @property
    def bank_through(self) -> date:
        return max(line.posted for line in self.bank)

    @property
    def batches_through(self) -> date:
        return max(t.batch_date for t in self.txns.values())

    def has_batch(self, store: str, day: date) -> bool:
        return any(t.store == store and t.batch_date == day for t in self.txns.values())


def receipt_number(receipt_id: str) -> int:
    return int(receipt_id.split("-")[1])


def to_utc(local: datetime, store: str) -> datetime:
    return local.replace(tzinfo=TIME_ZONES[store]).astimezone(UTC)


def cents(text: str) -> int:
    match = re.fullmatch(r"(-?)(\(?)\$?([\d,]+)\.(\d\d)(\)?)", text.strip())
    if not match or bool(match[2]) != bool(match[5]):
        raise ValueError(f"not a money amount: {text!r}")
    value = int(match[3].replace(",", "")) * 100 + int(match[4])
    return -value if match[1] or match[2] else value


def dollars(value: int) -> str:
    return f"{'-' if value < 0 else ''}${abs(value) // 100:,}.{abs(value) % 100:02d}"


def rows(path: Path):
    with path.open(newline="") as handle:
        reader = csv.DictReader(handle)
        for row in reader:
            yield f"{path.parent.name}/{path.name}:{reader.line_num}", row


def read_receipts(path: Path) -> list[Receipt]:
    with path.open(newline="") as handle:
        header = next(csv.reader(handle))
    store = path.stem.removeprefix("cashiering_")
    out = []
    for source, r in rows(path):
        if header == STANDARD:
            if r["store_code"] != store:
                raise ValueError(f"{source}: store {r['store_code']} in {path.name}")
            out.append(Receipt(r["receipt_id"], store, datetime.fromisoformat(r["posted_at"]),
                               r["customer_ref"].removeprefix("CUST-"), r["tender"], "",
                               r["card_last4"], cents(r["amount"]), r["source_doc"], source))
        elif header == C1_LAYOUT:
            card = r["Pay Type"] in ("CREDIT", "DEBIT")
            at = datetime.strptime(f"{r['Date']} {r['Time']}", "%m/%d/%Y %I:%M %p")
            out.append(Receipt(r["Receipt No"], store, at, r["Cust #"],
                               "CARD" if card else r["Pay Type"], r["Pay Type"] if card else "",
                               r["Last 4"], cents(r["Amount"]), r["RO/Deal"], source))
        else:
            raise ValueError(f"{path}: unknown column layout {header}")
    unknown = {r.tender for r in out} - {"CARD", "CASH", "CHECK"}
    if unknown:
        raise ValueError(f"{path}: unknown tender {unknown}")
    return out


def read_txns(path: Path, by_merchant: dict[str, str]) -> list[Txn]:
    out = []
    for source, r in rows(path):
        store = by_merchant[r["merchant_id"]]
        at = datetime.fromisoformat(r["txn_time_utc"]).astimezone(TIME_ZONES[store])
        txn = Txn(r["txn_id"], r["settlement_batch"], store, r["card_last4"],
                  at.replace(tzinfo=None), r["type"], cents(r["gross_amount"]),
                  cents(r["fee"]), cents(r["net_amount"]), r["reference"], source)
        if txn.gross - txn.fee != txn.net:
            raise ValueError(f"{source}: gross less fee is not net")
        out.append(txn)
    return out


def files_in_date_order(weeks: list[str], root: Path) -> list[tuple[str, list[list[Receipt]]]]:
    """Order folders by the newest receipt inside, so names like week10 do not matter."""
    loaded = [(week, [read_receipts(p) for p in sorted((root / week).glob("cashiering_*.csv"))])
              for week in set(weeks)]
    return sorted(loaded, key=lambda w: (max(r.at for file in w[1] for r in file), w[0]))


def load(weeks: list[str], root: Path = ROOT) -> Ledger:
    stores = {r["store_code"]: Store(r["store_code"], r["merchant_id"], r["bank_account"])
              for _, r in rows(root / "stores.csv")}
    by_merchant = {s.merchant_id: s.code for s in stores.values()}
    versions: dict[str, list[Receipt]] = {}
    txns: dict[str, Txn] = {}
    bank: Counter = Counter()
    notes = []

    for week, files in files_in_date_order(weeks, root):
        folder = root / week
        for file in files:
            for receipt in file:
                history = versions.setdefault(receipt.id, [])
                if history and history[-1] == receipt:
                    notes.append(f"{receipt.id} repeated at {receipt.source}, counted once")
                    continue
                if history:
                    changed = f"{dollars(history[-1].cents)} to {dollars(receipt.cents)}"
                    notes.append(f"{receipt.id} changed from {changed} at {receipt.source}")
                history.append(receipt)
        repeats = 0
        for txn in read_txns(folder / "processor_settlements.csv", by_merchant):
            old = txns.get(txn.id)
            if old and old != txn:
                # The processor may fill in or drop a reference later. Nothing else may change.
                if replace(old, ref="") != replace(txn, ref="") or (old.ref and txn.ref):
                    raise ValueError(f"{txn.source}: {txn.id} differs from {old.source}")
                notes.append(f"{txn.id} reference is {old.ref or txn.ref}, blank in another file")
                txn = replace(txn, ref=old.ref or txn.ref)
            repeats += old is not None
            txns[txn.id] = txn
        if repeats:
            notes.append(f"{week}: {repeats} processor rows already loaded, counted once")
        # Bank lines have no ID. Within one file identical lines are separate
        # deposits; across files they are the same line exported again.
        seen = Counter((date.fromisoformat(r["posted_date"]), r["account"], r["description"],
                        cents(r["amount"])) for _, r in rows(folder / "bank_activity.csv"))
        bank |= seen

    lines = [BankLine(*key, copy=n) for key, count in bank.items() for n in range(count)]
    return Ledger(stores, versions, txns, sorted(lines, key=lambda b: (b.posted, b.account)), notes)


def without_references(ledger: Ledger, hidden: set[str]) -> Ledger:
    """The same ledger with some processor references blanked, for testing."""
    txns = {k: replace(t, ref="") if k in hidden else t for k, t in ledger.txns.items()}
    return replace(ledger, txns=txns)
