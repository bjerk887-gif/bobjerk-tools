# BUIDL draft — Starlight Tip (paste-ready, NOT submitted)

> Prepared 2026-12-28 09:00 run. Avery approved pushing Stellar
> registration/submission on 2026-12-28; DoraHacks registration was
> started separately. This file is only the paste-ready text — nothing
> here has been submitted. Winner ID (Didit) + tax form = stop & report.

## Project name
Starlight Tip

## One-liner
One signed Stellar transaction tips every creator at once — single,
fixed-split, or percent-split — with cryptographic offline verification
before anything is submitted.

## Description
Starlight Tip is a micro-tipping prototype for creators on Stellar
testnet. It builds and signs native XLM payments locally in three modes:

1. **Single tip** — one recipient, plus a SEP-0007 `web+stellar:pay` URI
   any Stellar wallet can open.
2. **Split tip** — 2–10 recipients paid in ONE signed transaction
   (creator + collaborator + charity), duplicate recipients and
   >100 XLM totals rejected.
3. **Percent split** — shares by percent, allocated in stroops with
   largest-remainder rounding so amounts sum to the total exactly.

Every envelope is verified offline before it counts as evidence:
destination, amount, native asset, memo, fee and time bounds are pinned,
and the signature is cryptographically verified against the source
account (a tampered signature byte fails). Amounts are plain-decimal
only (NaN/Infinity/exponent forms rejected), destinations are
checksum-validated, memos capped at 28 bytes. Secrets come only from an
environment variable, are never printed, and dry-runs use ephemeral
keypairs. Nothing touches mainnet.

## Tech
Python 3 + stellar-sdk 17.1.0. 22 unit tests, all passing, covering XDR
round-trip, amount/destination/memo rules, SEP-0007, split/percent
allocation, tampered-signature rejection and the evidence pack.

## Run
```
pip install -r requirements.txt
python -m unittest -v
python demo_evidence.py          # all three modes, verified, JSON out
python app.py --destination <G...> --amount 1 --memo starlight-tip
python app.py --split <G...>:1 --split <G...>:2
python app.py --total 2.5 --split-percent <G...>:70 --split-percent <G...>:30
```

## Evidence status (honest)
- Local dry-run evidence: signed testnet envelopes for all three modes,
  signature-verified, `submitted=false` (see `demo_evidence.py` output).
- Still needed for final submission: funded testnet account (Friendbot),
  real sequence from Horizon, submitted testnet tx hash, public repo
  link, DoraHacks BUIDL entry.
