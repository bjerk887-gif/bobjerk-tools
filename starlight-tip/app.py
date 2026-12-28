"""Starlight Tip — Stellar testnet micro-tip prototype (offline dry-run by default).

Builds and signs a native XLM payment transaction locally. It never prints a
secret key, never touches mainnet, and submits nothing unless a future,
separately approved step adds submission with testnet evidence.
"""
from __future__ import annotations
import argparse, os, re, sys
from decimal import Decimal, InvalidOperation
from urllib.parse import quote
from stellar_sdk import Account, Asset, Keypair, Network, TransactionBuilder, TransactionEnvelope

PUBLIC_KEY_RE = re.compile(r"^G[A-Z2-7]{55}$")

AMOUNT_RE = re.compile(r"^\d+(\.\d+)?$")

def validate_amount(text: str) -> str:
    # Plain decimal only: rejects NaN/Infinity, exponent and underscore forms
    # that Decimal() would otherwise accept (found 2026-12-26 17:00 run).
    if not AMOUNT_RE.match(text.strip()):
        raise ValueError("amount must be a plain decimal number")
    try:
        amount = Decimal(text.strip())
    except InvalidOperation:
        raise ValueError("amount must be a number")
    if not amount.is_finite():
        raise ValueError("amount must be finite")
    if amount <= 0 or amount > Decimal("100"):
        raise ValueError("amount must be >0 and <=100 XLM for this prototype")
    # Stellar allows at most 7 decimal places.
    if -amount.as_tuple().exponent > 7:
        raise ValueError("amount has more than 7 decimal places")
    return format(amount.normalize(), "f")

def validate_destination(dest: str) -> str:
    if not PUBLIC_KEY_RE.match(dest):
        raise ValueError("destination must be a Stellar public key (G..., 56 chars)")
    Keypair.from_public_key(dest)  # checksum validation
    return dest

def sep0007_uri(destination: str, amount: str, memo: str) -> str:
    return (f"web+stellar:pay?destination={destination}&amount={amount}"
            f"&memo={quote(memo)}&memo_type=MEMO_TEXT")

def build_signed_payment(source: Keypair, destination: str, amount: str,
                         memo: str = "starlight-tip", sequence: int = 1) -> str:
    """Return signed transaction envelope XDR (testnet passphrase)."""
    amount = validate_amount(amount)
    destination = validate_destination(destination)
    if len(memo.encode()) > 28:
        raise ValueError("memo exceeds 28 bytes")
    account = Account(source.public_key, sequence)
    tx = (TransactionBuilder(account, Network.TESTNET_NETWORK_PASSPHRASE, base_fee=100)
          .append_payment_op(destination, Asset.native(), amount)
          .add_text_memo(memo)
          .set_timeout(300)
          .build())
    tx.sign(source)
    return tx.to_xdr()

def _verify_source_signature(env) -> str:
    """Cryptographically verify the single signature against the tx source.

    2026-12-27 21:00: verify_* previously only counted signatures, so an
    envelope with a tampered signature byte still passed as evidence.
    Returns the tx hash hex; raises ValueError on a bad signature.
    """
    if len(env.signatures) != 1:
        raise ValueError(f"expected exactly 1 signature, got {len(env.signatures)}")
    source = env.transaction.source.account_id
    try:
        Keypair.from_public_key(source).verify(
            env.hash(), env.signatures[0].signature)
    except Exception as e:
        raise ValueError(f"signature does not verify for source: {e}") from e
    return env.hash_hex()

def verify_signed_payment(xdr: str, expected_destination: str, expected_amount: str, expected_memo: str | None = None) -> dict:
    """Offline evidence check (2026-12-26 21:00): parse signed XDR under the
    TESTNET passphrase only and confirm destination/amount/native asset.
    Raises ValueError on any mismatch; submits nothing, touches no network."""
    expected_amount = validate_amount(expected_amount)
    expected_destination = validate_destination(expected_destination)
    try:
        env = TransactionEnvelope.from_xdr(xdr, Network.TESTNET_NETWORK_PASSPHRASE)
    except Exception as e:
        raise ValueError(f"unparsable testnet XDR: {e}") from e
    tx = env.transaction
    tx_hash = _verify_source_signature(env)
    if len(tx.operations) != 1:
        raise ValueError(f"expected exactly 1 operation, got {len(tx.operations)}")
    op = tx.operations[0]
    if op.destination.account_id != expected_destination:
        raise ValueError("destination mismatch")
    if validate_amount(str(op.amount)) != expected_amount:
        raise ValueError("amount mismatch")
    if not op.asset.is_native():
        raise ValueError("asset is not native XLM")
    # 2026-12-27 04:00: evidence must also pin memo/fee/timebounds, so a
    # swapped-memo or open-ended envelope cannot pass as the same tip.
    memo = getattr(tx.memo, "memo_text", None)
    if isinstance(memo, bytes): memo = memo.decode()
    if expected_memo is not None and memo != expected_memo:
        raise ValueError("memo mismatch")
    tb = getattr(tx.preconditions, "time_bounds", None) if tx.preconditions else None
    if not tb or not tb.max_time:
        raise ValueError("missing time bounds")
    if tx.fee <= 0:
        raise ValueError("non-positive fee")
    return {"source": tx.source.account_id, "destination": expected_destination,
            "amount": expected_amount, "asset": "native XLM",
            "signatures": len(env.signatures), "signature_valid": True,
            "tx_hash": tx_hash, "memo": memo, "fee": tx.fee,
            "network": "testnet",
            "submitted": False}



def parse_split_arg(text: str) -> tuple[str, str]:
    """Parse one --split DEST:AMOUNT CLI value (2026-12-27 14:00 run)."""
    dest, sep, amount = text.partition(":")
    if not sep or not dest or not amount:
        raise ValueError("--split expects DEST:AMOUNT")
    return validate_destination(dest.strip()), validate_amount(amount.strip())

def parse_percent_arg(text: str) -> tuple[str, str]:
    """Parse one --split-percent DEST:PCT CLI value (2026-12-27 17:00 run)."""
    dest, sep, pct = text.partition(":")
    if not sep or not dest or not pct:
        raise ValueError("--split-percent expects DEST:PCT")
    pct = pct.strip()
    if not AMOUNT_RE.match(pct):
        raise ValueError("percent must be a plain decimal number")
    value = Decimal(pct)
    if value <= 0 or value > 100:
        raise ValueError("percent must be >0 and <=100")
    if -value.as_tuple().exponent > 4:
        raise ValueError("percent has more than 4 decimal places")
    return validate_destination(dest.strip()), format(value.normalize(), "f")

def allocate_percent_split(total: str, shares) -> list[tuple[str, str]]:
    """Turn (destination, percent) shares of `total` XLM into exact amounts.

    Allocation is done in stroops (1 XLM = 10^7 stroops): floor each share,
    then hand the leftover stroops one each to the largest fractional
    remainders (ties keep input order), so amounts always sum to `total`
    exactly instead of drifting by rounding. Percents must sum to 100.
    """
    total = validate_amount(total)
    if not (2 <= len(shares) <= 10):
        raise ValueError("percent split needs 2-10 recipients")
    seen, parsed, pct_total = set(), [], Decimal("0")
    for dest, pct in shares:
        dest, pct = parse_percent_arg(f"{dest}:{pct}")
        if dest in seen:
            raise ValueError("duplicate recipient in percent split")
        seen.add(dest)
        pct_total += Decimal(pct)
        parsed.append((dest, Decimal(pct)))
    if pct_total != Decimal("100"):
        raise ValueError(f"percents must sum to 100, got {pct_total}")
    total_stroops = int(Decimal(total) * Decimal(10_000_000))
    raw = [Decimal(total_stroops) * pct / Decimal(100) for _, pct in parsed]
    stroops = [int(r) for r in raw]  # floor; all values positive
    leftover = total_stroops - sum(stroops)
    order = sorted(range(len(parsed)),
                   key=lambda i: (-(raw[i] - stroops[i]), i))
    for i in order[:leftover]:
        stroops[i] += 1
    if any(s <= 0 for s in stroops):
        raise ValueError("a share rounds to zero stroops; raise total or percent")
    return [(dest, validate_amount(format(Decimal(s) / Decimal(10_000_000), "f")))
            for (dest, _), s in zip(parsed, stroops)]

def main(argv=None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--destination",
                   help="single-tip destination (omit when using --split)")
    p.add_argument("--split", action="append", metavar="DEST:AMOUNT",
                   help="split-tip recipient, repeat 2-10 times")
    p.add_argument("--split-percent", action="append", metavar="DEST:PCT",
                   help="percent-share recipient, repeat 2-10 times, PCTs sum to 100")
    p.add_argument("--total", help="total XLM for --split-percent")
    p.add_argument("--amount", default="1")
    p.add_argument("--memo", default="starlight-tip")
    p.add_argument("--sequence", type=int, default=1,
                   help="source account sequence (fetch from Horizon in approved live step)")
    args = p.parse_args(argv)
    secret = os.environ.get("STELLAR_TESTNET_SECRET")
    source = Keypair.from_secret(secret) if secret else Keypair.random()
    if not secret:
        print("note: ephemeral keypair for dry-run only; set STELLAR_TESTNET_SECRET for a funded testnet account", file=sys.stderr)
    print(f"source_public_key={source.public_key}")
    modes = sum(bool(x) for x in (args.destination, args.split, args.split_percent))
    if modes > 1:
        p.error("--destination, --split and --split-percent are mutually exclusive")
    if args.total and not args.split_percent:
        p.error("--total is only for --split-percent")
    if args.split_percent:
        if not args.total:
            p.error("--split-percent needs --total")
        recips = allocate_percent_split(
            args.total, [parse_percent_arg(x) for x in args.split_percent])
        print(f"percent_split={recips}")
        xdr = build_split_payment(source, recips, args.memo, args.sequence)
        print(f"signed_xdr={xdr}")
        v = verify_split_payment(xdr, recips, args.memo)
    elif args.split:
        recips = [parse_split_arg(x) for x in args.split]
        xdr = build_split_payment(source, recips, args.memo, args.sequence)
        print(f"signed_xdr={xdr}")
        v = verify_split_payment(xdr, recips, args.memo)
    else:
        if not args.destination:
            p.error("--destination is required unless --split is used")
        xdr = build_signed_payment(source, args.destination, args.amount, args.memo, args.sequence)
        print(f"sep0007={sep0007_uri(args.destination, validate_amount(args.amount), args.memo)}")
        print(f"signed_xdr={xdr}")
        v = verify_signed_payment(xdr, args.destination, args.amount, args.memo)
    print(f"verified={v}")
    print("submitted=false network=testnet")
    return 0


# --- 2026-12-27 09:00: split tip (one tx, many creators) -----------------
# A single signed testnet tx paying 2-10 recipients at once: the use case a
# tip jar actually needs (creator + collaborator + charity) and stronger
# hackathon evidence than a lone payment. Still offline, submitted=false.
def _validate_recipients(recipients):
    if not (2 <= len(recipients) <= 10):
        raise ValueError("split tip needs 2-10 recipients")
    seen, out, total = set(), [], Decimal("0")
    for dest, amount in recipients:
        dest = validate_destination(dest)
        if dest in seen:
            raise ValueError("duplicate recipient in split tip")
        seen.add(dest)
        amt = validate_amount(str(amount))
        total += Decimal(amt)
        out.append((dest, amt))
    if total > Decimal("100"):
        raise ValueError("split total must be <=100 XLM for this prototype")
    return out, format(total.normalize(), "f")

def build_split_payment(source: Keypair, recipients, memo: str = "starlight-split",
                        sequence: int = 1) -> str:
    """Return signed XDR paying every (destination, amount) in one testnet tx."""
    recips, _ = _validate_recipients(recipients)
    if len(memo.encode()) > 28:
        raise ValueError("memo exceeds 28 bytes")
    builder = TransactionBuilder(Account(source.public_key, sequence),
                                 Network.TESTNET_NETWORK_PASSPHRASE, base_fee=100)
    for dest, amt in recips:
        builder.append_payment_op(dest, Asset.native(), amt)
    tx = builder.add_text_memo(memo).set_timeout(300).build()
    tx.sign(source)
    return tx.to_xdr()

def verify_split_payment(xdr: str, recipients, expected_memo: str | None = None) -> dict:
    """Offline check: op list must match recipients exactly, in order."""
    recips, total = _validate_recipients(recipients)
    try:
        env = TransactionEnvelope.from_xdr(xdr, Network.TESTNET_NETWORK_PASSPHRASE)
    except Exception as e:
        raise ValueError(f"unparsable testnet XDR: {e}") from e
    tx = env.transaction
    tx_hash = _verify_source_signature(env)
    if len(tx.operations) != len(recips):
        raise ValueError(f"expected {len(recips)} operations, got {len(tx.operations)}")
    for op, (dest, amt) in zip(tx.operations, recips):
        if op.destination.account_id != dest:
            raise ValueError("recipient mismatch")
        if validate_amount(str(op.amount)) != amt:
            raise ValueError("amount mismatch")
        if not op.asset.is_native():
            raise ValueError("asset is not native XLM")
    memo = getattr(tx.memo, "memo_text", None)
    if isinstance(memo, bytes): memo = memo.decode()
    if expected_memo is not None and memo != expected_memo:
        raise ValueError("memo mismatch")
    tb = getattr(tx.preconditions, "time_bounds", None) if tx.preconditions else None
    if not tb or not tb.max_time:
        raise ValueError("missing time bounds")
    if tx.fee <= 0:
        raise ValueError("non-positive fee")
    return {"source": tx.source.account_id, "recipients": len(recips),
            "total": total, "asset": "native XLM", "memo": memo,
            "signature_valid": True, "tx_hash": tx_hash,
            "fee": tx.fee, "network": "testnet", "submitted": False}

if __name__ == "__main__":
    raise SystemExit(main())
