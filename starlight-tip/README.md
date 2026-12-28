# Starlight Tip — Stellar Hacks Full Orbit (local prototype, not submitted)

Verified earlier (2026-12-26, official rules https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules):
$10,000 XLM pool (3000/2000/1250/1000/750/400x5), deadline 2026-12-29 20:00 UTC,
18+, winner payee Didit ID + W-9/W-8BEN within 14 days. Submission needs DoraHacks
BUIDL, public repo + README, Stellar testnet/mainnet evidence (contract ID or tx
hash), run instructions/live link; only work from 2026-12-14 to 12-29 counts.
Amount >$100: group discussion before registering/submitting. No card/payment.

## What works now
- `app.py`: validates destination checksum + amount (<=100 XLM, <=7 dp) + memo
  (<=28 bytes), builds/signs a native XLM payment on the **testnet** passphrase,
  emits signed XDR + SEP-0007 `web+stellar:pay` URI. Secret only from
  `STELLAR_TESTNET_SECRET` env, never printed; dry-run uses an ephemeral keypair.
- `test_app.py`: XDR round-trip, signature, amount/destination/memo rules, SEP-0007.
- Deps: `stellar-sdk==17.1.0` in local `.venv` (official PyPI).

## Run
```
.venv/bin/python -m unittest -v
.venv/bin/python app.py --destination <G...public key> --amount 1 --memo starlight-tip
```

## Still missing before any submission
1. Group decision (>$100 rule) + who registers (18+/identity/tax if winner).
2. Funded testnet account (Friendbot) + real sequence from Horizon + submitted
   testnet tx hash as evidence — external step, not done in this run.
3. Public repo, live/demo link, optional demo video, DoraHacks BUIDL.

## 2026-12-26 17:00 run
- Hardened `validate_amount`: plain decimal only (rejects NaN/Infinity/1e2/1_0/.5/+1; NaN previously raised InvalidOperation, not ValueError). Tests 5→7, all pass. Still local, submitted=false.

## 2026-12-27 04:00 run
- verify_signed_payment now also pins memo (expected_memo), positive fee and time bounds (preconditions.time_bounds); unittest 10→11 all pass. Still local, submitted=false.

## 2026-12-27 09:00 run
- Split tip: `build_split_payment`/`verify_split_payment` pay 2-10 recipients
  in ONE signed testnet tx (duplicate recipient and >100 XLM total rejected,
  memo/fee/time-bounds pinned on verify). unittest 11→14, all pass.
  Still local dry-run, submitted=false; no Friendbot/Horizon/DoraHacks step.

## 2026-12-27 14:00 run
- Split tip wired into CLI: `--split DEST:AMOUNT` (repeat 2-10), mutually
  exclusive with `--destination`; entry guard moved to end of file (split
  defs sat below it, unreachable from CLI). `parse_split_arg` + CLI dry-run
  tests added: unittest 14→16, all pass. Dry-run evidence (ephemeral keys,
  submitted=false) in `comp-20261227-1400/stellar-split-dryrun.txt`.
- Public-repo readiness: `requirements.txt` (stellar-sdk==17.1.0) and
  `.gitignore` (.venv/__pycache__/.env) added. Still local, not submitted.

## 2026-12-27 17:00 run
- Percent split: `--split-percent DEST:PCT` (2-10, PCTs sum to 100) with
  `--total XLM`; `allocate_percent_split` allocates in stroops (floor +
  largest-remainder leftover) so amounts sum to the total exactly.
  Duplicate recipient, non-100 sum and zero-stroop shares rejected.
  unittest 16→19, all pass. Dry-run evidence (ephemeral keys,
  submitted=false) in `comp-20261227-1700/stellar-percent-dryrun.txt`.
  Still local, not submitted.

## 2026-12-28 09:00 run
- `demo_evidence.py`: one command runs single/split/percent modes with
  ephemeral keys, verifies each signature, prints JSON evidence
  (tx hashes + SEP-0007, submitted=false, no secret). unittest 21→22.
- `BUIDL-DRAFT.md`: paste-ready DoraHacks text (not submitted).
- Secret scan over repo files (excl .venv): clean. Avery approved
  pushing registration/submission 2026-12-28; registration handled
  separately, winner ID/tax = stop & report. Still missing: Friendbot
  funded account, Horizon sequence, submitted testnet tx hash, public
  repo link. Deadline 2026-12-29 20:00 UTC.
