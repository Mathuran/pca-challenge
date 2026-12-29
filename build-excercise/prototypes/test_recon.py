"""python3 -m unittest"""

import shutil
import tempfile
import unittest
from datetime import date, time
from pathlib import Path

from findings import bank_findings, card_findings, expected_posting
from ledger import ROOT, cents, load
from match import cascade
from run import cutoff_range

BOTH = ["week1", "week2"]


def answers(weeks, root=ROOT):
    ledger = load(weeks, root)
    links = cascade(ledger)
    found = card_findings(ledger, links) + bank_findings(ledger, links)
    assert all(f.next_step for f in found)
    return {(f.level, f.kind, f.subject, f.cents) for f in found}


class Loading(unittest.TestCase):
    def test_money_formats(self):
        self.assertEqual([cents(s) for s in ("$1,435.32", "-$45.00", "(96.15)", "775.63")],
                         [143532, -4500, -9615, 77563])
        for bad in ("", "12", "(5.00", "1.234"):
            with self.assertRaises(ValueError):
                cents(bad)

    def test_order_and_reloading_do_not_matter(self):
        self.assertEqual(answers(BOTH), answers(["week2", "week1", "week1"]))

    def test_posting_dates_skip_weekends_and_holidays(self):
        for batch, due in (((2026, 11, 10), (2026, 11, 12)), ((2026, 11, 14), (2026, 11, 17)),
                           ((2026, 12, 31), (2027, 1, 4)), ((2027, 1, 15), (2027, 1, 19))):
            self.assertEqual(expected_posting(date(*batch)), date(*due))


class Weeks(unittest.TestCase):
    def assert_moves(self, before, after):
        week1, both = answers(["week1"]), answers(BOTH)
        self.assertIn(before, week1)
        self.assertNotIn(before, both)
        self.assertIn(after, both)

    def test_late_settlement_clears(self):
        self.assert_moves(("action", "no charge found", "C-3016", -31825),
                          ("closed", "settled late", "C-3016", 0))

    def test_double_charge_clears_but_keeps_the_lost_fee(self):
        self.assert_moves(("action", "appears charged twice", "A-1043", 41260),
                          ("closed", "charged twice, refunded", "A-1043", -1227))

    def test_edited_receipt_leaves_a_trail(self):
        self.assert_moves(("action", "underpaid", "A-1068", -18000),
                          ("check", "receipt changed after the fact", "A-1068", -18000))

    def test_missing_deposit_turns_up_late(self):
        self.assert_moves(("action", "deposit missing", "A1 batch 2026-11-12", -631495),
                          ("closed", "deposited late", "A1 batch 2026-11-12", 0))

    def test_ties_are_not_guessed(self):
        tie = ("action", "one of these, different customers", "A-1062, A-1063", -12995)
        self.assertIn(tie, answers(["week1"]))
        self.assertIn(tie, answers(BOTH))

    def test_split_payment_is_not_reported(self):
        self.assertFalse([a for a in answers(BOTH) if "A-1049" in a[2]])

    def test_cross_store_refund_uses_the_real_clock(self):
        week1 = answers(["week1"])
        self.assertIn(("check", "settled at the wrong store", "A-1052", 18000), week1)
        self.assertIn(("action", "no refund found", "B-2049", 18000), week1)

    def test_same_last4_with_different_customers_is_not_a_duplicate(self):
        self.assertFalse([a for a in answers(BOTH) if a[1] == "same refund paid twice?"])

    def test_cutoff_range_comes_from_settled_sales(self):
        ledger = load(BOTH)
        latest, earliest = cutoff_range(ledger, cascade(ledger), "B1")
        self.assertEqual((latest[1], earliest[1]), ("B-2104", "B-2080"))
        self.assertLess(latest[0], time(20))
        self.assertLess(time(20), earliest[0])


class ChangedFiles(unittest.TestCase):
    """Errors that a later file could contain, made by editing copies of the real ones."""

    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name) / "data"
        shutil.copytree(ROOT, self.root, ignore=shutil.ignore_patterns("prototypes"))

    def edit(self, name, old, new):
        path = self.root / name
        text = path.read_text()
        self.assertEqual(text.count(old), 1, old)
        path.write_text(text.replace(old, new))

    def drop(self, name, text):
        path = self.root / name
        lines = path.read_text().splitlines()
        kept = [line for line in lines if text not in line]
        self.assertLess(len(kept), len(lines))
        path.write_text("\n".join(kept) + "\n")

    def add(self, name, *lines):
        path = self.root / name
        path.write_text(path.read_text().rstrip() + "\n" + "\n".join(lines) + "\n")

    def result(self, weeks=BOTH):
        return answers(weeks, self.root)

    def test_same_files_under_a_new_name_change_nothing(self):
        shutil.copytree(self.root / "week1", self.root / "week3")
        self.assertEqual(answers(BOTH), self.result([*BOTH, "week3"]))

    def test_folder_names_do_not_decide_which_edit_wins(self):
        (self.root / "week2").rename(self.root / "week10")
        (self.root / "week1").rename(self.root / "week9")
        self.assertEqual(answers(BOTH), self.result(["week10", "week9"]))

    def test_card_charge_on_a_cash_receipt(self):
        self.edit("week1/processor_settlements.csv", "88.00,2.85,85.15,", "88.00,2.85,85.15,C-3011")
        self.assertIn(("action", "card money on a cash receipt", "T-70162", 8800), self.result())

    def test_refund_to_another_card(self):
        self.edit("week1/processor_settlements.csv", "T-70095,MID-C1,1414", "T-70095,MID-C1,9999")
        self.assertIn(("action", "refund went to another card", "C-3031", -9615), self.result())

    def test_chargeback_returned_to_another_store(self):
        self.edit("week2/bank_activity.csv", "x4402,CHARGEBACK REVERSAL", "x4401,CHARGEBACK REVERSAL")
        self.assertIn(("action", "chargeback in the wrong account", "T-70005", -87520), self.result())

    def test_one_store_missing_from_the_processor_file(self):
        self.drop("week2/processor_settlements.csv", "B-20261121-A1")
        found = self.result()
        self.assertIn("batch missing from the file", {f[1] for f in found if f[2] == "A1 batch 2026-11-21"})
        self.assertFalse([f for f in found if f[1] == "not settled yet" and f[2].startswith("A-")])

    def test_same_refund_paid_twice_to_one_customer(self):
        self.edit("week1/cashiering_B1.csv", "CUST-94019", "CUST-32103")
        self.assertIn(("check", "same refund paid twice?", "T-70124, T-70279", -18000), self.result())

    def test_tie_for_one_customer_says_so(self):
        self.edit("week1/cashiering_A1.csv", "CUST-49923", "CUST-81298")
        self.assertIn(("action", "one of these, same customer", "A-1062, A-1063", -12995), self.result())

    def test_refund_that_references_the_original_sale(self):
        self.add("week2/cashiering_A1.csv",
                 "A-1149,A1,2026-11-18 12:00:00,CUST-20920,CARD,7114,-$716.47,RO-5954")
        self.add("week2/processor_settlements.csv", "B-20261118-A1,T-80001,MID-A1,7114,"
                 "2026-11-18T18:01:00Z,REFUND,-716.47,0.00,-716.47,A-1007")
        self.assertFalse([f for f in self.result() if f[2] in ("A-1007", "A-1149")])

    def test_partial_refund_without_a_receipt_is_not_an_underpayment(self):
        self.add("week2/processor_settlements.csv", "B-20261118-A1,T-80004,MID-A1,7114,"
                 "2026-11-18T18:01:00Z,REFUND,-100.00,0.00,-100.00,A-1007")
        found = [f for f in self.result() if f[2] == "A-1007"]
        self.assertEqual(found, [("check", "refund with no receipt", "A-1007", -10000)])

    def test_refund_issued_twice(self):
        self.add("week2/processor_settlements.csv", "B-20261118-C1,T-80002,MID-C1,1414,"
                 "2026-11-18T18:01:00Z,REFUND,-96.15,0.00,-96.15,C-3031")
        self.assertIn(("action", "refunded twice", "C-3031", -9615), self.result())

    def test_refund_that_returns_the_surcharge(self):
        self.add("week2/cashiering_C1.csv",
                 'C-3140,11/18/2026,12:00 PM,28517,CREDIT,6318,"(1,240.82)",RO-4583')
        self.add("week2/processor_settlements.csv", "B-20261118-C1,T-80003,MID-C1,6318,"
                 "2026-11-18T19:01:00Z,REFUND,-1278.04,0.00,-1278.04,C-3140")
        self.assertFalse([f for f in self.result() if f[2] == "C-3140"])

    def test_one_missing_and_one_short_deposit_on_the_same_day(self):
        self.drop("week2/bank_activity.csv", "2203.28")
        self.edit("week2/bank_activity.csv", "9517.90", "9417.90")
        self.assertIn(("action", "deposit does not equal batch", "A1 batch 2026-11-14, 2026-11-16",
                       -230328), self.result())

    def test_short_combined_deposit(self):
        self.edit("week1/bank_activity.csv", "22038.45", "21988.45")
        self.assertIn(("action", "deposit does not equal batch", "A1 batch 2026-11-10, 2026-11-11",
                       -5000), self.result())

    def test_unknown_references_are_not_called_old(self):
        for ref in ("A-1999", "B-10012"):
            path = self.root / "week1/processor_settlements.csv"
            shutil.copy(ROOT / "week1/processor_settlements.csv", path)
            self.edit("week1/processor_settlements.csv", "B-1987", ref)
            self.assertIn(("action", "no receipt", "T-70004", 31000), self.result())

    def test_reference_filled_in_later_is_accepted(self):
        self.edit("week1/processor_settlements.csv", "20.66,681.49,B-2071", "20.66,681.49,")
        self.assertEqual(answers(BOTH), self.result())

    def test_changed_transaction_amount_stops_the_load(self):
        self.edit("week2/processor_settlements.csv", "702.15,20.66,681.49", "703.15,20.66,682.49")
        with self.assertRaises(ValueError):
            self.result()


if __name__ == "__main__":
    unittest.main()
