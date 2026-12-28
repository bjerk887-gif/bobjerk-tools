#!/usr/bin/env python3
"""One-command offline evidence pack for Starlight Tip (2026-12-28 09:00).

Runs all three modes (single / split / percent-split) with ephemeral
keypairs, cryptographically verifies each signed testnet envelope, and
emits a JSON summary: tx hashes, amounts, SEP-0007 URI, submitted=false.
No secret is printed or stored, no network is touched, nothing is
submitted. This is demo evidence only; a real submission still needs a
funded testnet account + submitted tx hash (separately approved step).
"""
import json, sys
from stellar_sdk import Keypair
from app import (allocate_percent_split, build_signed_payment,
                 build_split_payment, sep0007_uri, verify_signed_payment,
                 verify_split_payment)

def build_evidence() -> dict:
    src = Keypair.random()
    a, b, c = (Keypair.random().public_key for _ in range(3))
    single_xdr = build_signed_payment(src, a, "1.5", "starlight-tip", 1)
    split_recips = [(a, "1"), (b, "2")]
    split_xdr = build_split_payment(src, split_recips, "starlight-split", 2)
    pct_recips = allocate_percent_split("2.5", [(b, "70"), (c, "30")])
    pct_xdr = build_split_payment(src, pct_recips, "starlight-pct", 3)
    return {
        "project": "Starlight Tip",
        "network": "testnet",
        "submitted": False,
        "keys": "ephemeral dry-run keypairs; no secret stored or printed",
        "source_public_key": src.public_key,
        "single": verify_signed_payment(single_xdr, a, "1.5", "starlight-tip"),
        "sep0007": sep0007_uri(a, "1.5", "starlight-tip"),
        "split": verify_split_payment(split_xdr, split_recips, "starlight-split"),
        "percent_split_amounts": pct_recips,
        "percent_split": verify_split_payment(pct_xdr, pct_recips, "starlight-pct"),
    }

if __name__ == "__main__":
    json.dump(build_evidence(), sys.stdout, indent=2)
    print()
