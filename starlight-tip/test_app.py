import unittest
from stellar_sdk import Keypair, Network, TransactionEnvelope
from app import build_signed_payment, sep0007_uri, validate_amount, validate_destination, verify_signed_payment

class TestStarlightTip(unittest.TestCase):
    def setUp(self):
        self.src, self.dst = Keypair.random(), Keypair.random()
    def test_signed_xdr_roundtrip(self):
        xdr = build_signed_payment(self.src, self.dst.public_key, "1.5", "tip", 7)
        env = TransactionEnvelope.from_xdr(xdr, Network.TESTNET_NETWORK_PASSPHRASE)
        self.assertEqual(env.transaction.source.account_id, self.src.public_key)
        self.assertEqual(len(env.signatures), 1)
        op = env.transaction.operations[0]
        self.assertEqual(op.destination.account_id, self.dst.public_key)
        self.assertEqual(op.amount, "1.5")
    def test_amount_rules(self):
        self.assertEqual(validate_amount("0.0000001"), "0.0000001")
        for bad in ["0", "-1", "101", "0.00000001", "abc"]:
            with self.assertRaises(ValueError): validate_amount(bad)
    def test_destination_checksum(self):
        self.assertEqual(validate_destination(self.dst.public_key), self.dst.public_key)
        with self.assertRaises(Exception): validate_destination("G" + "A" * 55)
    def test_sep0007(self):
        uri = sep0007_uri(self.dst.public_key, "2", "a b")
        self.assertTrue(uri.startswith("web+stellar:pay?destination=G"))
        self.assertIn("memo=a%20b", uri)
    def test_memo_too_long(self):
        with self.assertRaises(ValueError):
            build_signed_payment(self.src, self.dst.public_key, "1", "x" * 29)

if __name__ == "__main__":
    unittest.main()

class TestAmountHardening(unittest.TestCase):
    def test_rejects_non_plain_forms(self):
        for bad in ["NaN", "Infinity", "-Infinity", "", "1_0", "1e2", ".5", "1.", "+1"]:
            with self.assertRaises(ValueError, msg=bad):
                validate_amount(bad)
    def test_accepts_plain(self):
        self.assertEqual(validate_amount(" 2.50 "), "2.5")
        self.assertEqual(validate_amount("100"), "100")

class TestVerifySignedPayment(unittest.TestCase):
    def setUp(self):
        self.src, self.dst = Keypair.random(), Keypair.random()
        self.xdr = build_signed_payment(self.src, self.dst.public_key, "1.5", "tip", 7)
    def test_verify_ok(self):
        v = verify_signed_payment(self.xdr, self.dst.public_key, "1.50")
        self.assertEqual(v["amount"], "1.5"); self.assertFalse(v["submitted"])
        self.assertEqual(v["network"], "testnet"); self.assertEqual(v["signatures"], 1)
    def test_verify_rejects_wrong_dest_and_amount(self):
        other = Keypair.random().public_key
        with self.assertRaises(ValueError): verify_signed_payment(self.xdr, other, "1.5")
        with self.assertRaises(ValueError): verify_signed_payment(self.xdr, self.dst.public_key, "2")
    def test_verify_rejects_garbage(self):
        with self.assertRaises(ValueError): verify_signed_payment("not-xdr", self.dst.public_key, "1.5")

class TestVerifyMemoFeeTimebounds(unittest.TestCase):
    def test_memo_pinned(self):
        src,dst=Keypair.random(),Keypair.random()
        xdr=build_signed_payment(src,dst.public_key,"1.5","tip",7)
        v=verify_signed_payment(xdr,dst.public_key,"1.5","tip")
        self.assertEqual(v["memo"],"tip"); self.assertGreater(v["fee"],0)
        with self.assertRaises(ValueError):
            verify_signed_payment(xdr,dst.public_key,"1.5","other")

from app import build_split_payment, verify_split_payment
class TestSplitTip(unittest.TestCase):
    def setUp(self):
        self.src = Keypair.random()
        self.a, self.b, self.c = (Keypair.random().public_key for _ in range(3))
    def test_split_roundtrip(self):
        recips = [(self.a, "1.5"), (self.b, "0.5"), (self.c, "2")]
        xdr = build_split_payment(self.src, recips, "split", 9)
        v = verify_split_payment(xdr, recips, "split")
        self.assertEqual((v["recipients"], v["total"], v["submitted"]), (3, "4", False))
    def test_split_rejects(self):
        with self.assertRaises(ValueError):  # only one recipient
            build_split_payment(self.src, [(self.a, "1")])
        with self.assertRaises(ValueError):  # duplicate recipient
            build_split_payment(self.src, [(self.a, "1"), (self.a, "1")])
        with self.assertRaises(ValueError):  # total over cap
            build_split_payment(self.src, [(self.a, "60"), (self.b, "60")])
    def test_verify_rejects_swapped_amounts(self):
        recips = [(self.a, "1.5"), (self.b, "0.5")]
        xdr = build_split_payment(self.src, recips, "split", 9)
        with self.assertRaises(ValueError):
            verify_split_payment(xdr, [(self.a, "0.5"), (self.b, "1.5")], "split")

from app import parse_split_arg, main as app_main
import contextlib, io
class TestSplitCli(unittest.TestCase):
    def test_parse_split_arg(self):
        dst = Keypair.random().public_key
        self.assertEqual(parse_split_arg(f"{dst}:1.50"), (dst, "1.5"))
        for bad in [dst, f"{dst}:", ":1", f"{dst}:abc"]:
            with self.assertRaises(ValueError, msg=bad):
                parse_split_arg(bad)
    def test_cli_split_dry_run(self):
        a, b = Keypair.random().public_key, Keypair.random().public_key
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            rc = app_main(["--split", f"{a}:1.5", "--split", f"{b}:0.5",
                           "--memo", "split-demo"])
        self.assertEqual(rc, 0)
        text = out.getvalue()
        self.assertIn("submitted=false", text)
        self.assertIn("'recipients': 2", text)
        self.assertIn("'total': '2'", text)

from decimal import Decimal
from app import allocate_percent_split, parse_percent_arg
class TestPercentSplit(unittest.TestCase):
    def setUp(self):
        self.a, self.b, self.c = (Keypair.random().public_key for _ in range(3))
    def test_exact_thirds_sum_to_total(self):
        # 1 XLM in thirds: stroop remainder goes to first largest fraction.
        recips = allocate_percent_split(
            "1", [(self.a, "33.3333"), (self.b, "33.3333"), (self.c, "33.3334")])
        self.assertEqual(sum(Decimal(x[1]) for x in recips), Decimal("1"))
        self.assertEqual([x[1] for x in recips],
                         ["0.333333", "0.333333", "0.333334"])
    def test_percent_rejects(self):
        with self.assertRaises(ValueError):  # sums to 90
            allocate_percent_split("10", [(self.a, "50"), (self.b, "40")])
        with self.assertRaises(ValueError):  # duplicate recipient
            allocate_percent_split("10", [(self.a, "50"), (self.a, "50")])
        with self.assertRaises(ValueError):  # tiny share -> zero stroops
            allocate_percent_split("0.0000002", [(self.a, "99.99"), (self.b, "0.01")])
        for bad in [f"{self.a}:0", f"{self.a}:101", f"{self.a}:1e1", f"{self.a}:"]:
            with self.assertRaises(ValueError, msg=bad): parse_percent_arg(bad)
    def test_cli_percent_dry_run(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(io.StringIO()):
            rc = app_main(["--split-percent", f"{self.a}:70",
                           "--split-percent", f"{self.b}:30",
                           "--total", "2.5", "--memo", "pct-demo"])
        self.assertEqual(rc, 0)
        text = out.getvalue()
        self.assertIn("submitted=false", text)
        self.assertIn("'total': '2.5'", text)
        self.assertIn("1.75", text); self.assertIn("0.75", text)

class TestSignatureVerification(unittest.TestCase):
    # 2026-12-27 21:00: counting signatures let a tampered byte pass.
    def _tamper(self, xdr):
        env = TransactionEnvelope.from_xdr(xdr, Network.TESTNET_NETWORK_PASSPHRASE)
        bad = bytearray(env.signatures[0].signature); bad[0] ^= 1
        env.signatures[0].signature = bytes(bad)
        return env.to_xdr()
    def test_tampered_single_rejected_and_hash_reported(self):
        src, dst = Keypair.random(), Keypair.random()
        xdr = build_signed_payment(src, dst.public_key, "1.5", "tip", 7)
        v = verify_signed_payment(xdr, dst.public_key, "1.5", "tip")
        self.assertTrue(v["signature_valid"]); self.assertEqual(len(v["tx_hash"]), 64)
        with self.assertRaises(ValueError):
            verify_signed_payment(self._tamper(xdr), dst.public_key, "1.5", "tip")
    def test_tampered_split_rejected(self):
        src = Keypair.random()
        recips = [(Keypair.random().public_key, "1"), (Keypair.random().public_key, "2")]
        xdr = build_split_payment(src, recips, "split", 9)
        self.assertTrue(verify_split_payment(xdr, recips, "split")["signature_valid"])
        with self.assertRaises(ValueError):
            verify_split_payment(self._tamper(xdr), recips, "split")

class TestDemoEvidence(unittest.TestCase):
    # 2026-12-28 09:00: one-command evidence pack for BUIDL/demo.
    def test_evidence_pack_all_modes_verified_no_secret(self):
        from demo_evidence import build_evidence
        ev = build_evidence()
        self.assertFalse(ev["submitted"]); self.assertEqual(ev["network"], "testnet")
        for mode in ("single", "split", "percent_split"):
            self.assertTrue(ev[mode]["signature_valid"], mode)
            self.assertEqual(len(ev[mode]["tx_hash"]), 64, mode)
            self.assertFalse(ev[mode]["submitted"], mode)
        self.assertEqual(ev["percent_split"]["total"], "2.5")
        self.assertTrue(ev["sep0007"].startswith("web+stellar:pay?"))
        import json as _json, re as _re
        self.assertIsNone(_re.search(r"\bS[A-Z2-7]{55}\b", _json.dumps(ev)))
