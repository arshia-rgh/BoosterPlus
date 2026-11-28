# Build 27 scope: the owner-adopted proposals and the round-23 findings

Build 26 (round 22's fixes) is on the review servers. The two new reviewers, art director and design-pro, reviewed it as round 23. The five original reviewers skip a separate pass on build 26; they review build 27 in round 24, together with the two new reviewers.

**Spec:** `../art-director/proposals-spec.md` is the build spec for P-1 to P-6 and AD1. Owner decisions: `../owner-decisions.md`, last sections. Money, jade and motion rules are unchanged, and no backend, schema or API change is allowed. Don't commit, push or deploy.

**Who builds what:**
- **A:** P-3's coin turn and the P-1 medallion boxes. Measure the 160 px coin faces: more than 60 KB per face, or more than 130 KB for the first view, is an owner decision (D10), with 2D emblems as the fallback.
- **B:** everything else, in the spec's order P-6, P-2, P-5, then P-1 and P-4 together, with A's medallions slotted in, then P-3's page wiring. B alone writes `frontend/build`.
- **Asset 3b** (the emblem-free plate for P-4) is being exported by the Krea session. Until the coordinator confirms its files exist, B builds P-4 against the layout and leaves the image slot pending. If it isn't ready by build time, build 27 ships P-1 without the portal, as the spec says.

## Required fixes (blocking for a reviewer)

| Item | Finding | Found by |
| --- | --- | --- |
| AD1 (P2) | `/orders/fa29eecc…0011/payment` at ≥ 768: the `.order-pay-prices` two-column grid (`payments/checkout.tsx:182`, `checkout.css:63`) reads "USD 270.00 Buyer fee (5%)", and the fee lines up with "Amount due". Fix: one full-width row per line at every width, modelled on the Review dialog. Acceptance as in the spec's last section. | art director F-01 (reproduced by the coordinator on build 26) |
| DP1 (P2) | Every fixed-package page shows "Selections changed. Check again for an updated result." on a fresh, untouched load, at all four widths. The prefill calls `setChanged(true)` (`catalog/dynamic-form.tsx:908`). Fix: only a visitor's own edit after a check sets "changed". Acceptance: no notice on a fresh load; the notice appears after an edit following a check. | design-pro F1 |
| DP2 (P3) | The "Latest update" status chips "In progress" and "Completed" are jade text with a jade border (`orders/order-workspace.css:460–464`), and the "New" badge is jade-filled. Jade must not be a status colour. Fix: the DESIGN.md status pattern (neutral or info chip; `--success` only where R-004 allows), with the "New" badge neutral. | design-pro F2 |

## Proposals to build (owner decisions)

P-1 to P-6, exactly as in `proposals-spec.md`, including its acceptance checks.

## Also fix in build 27 (non-blocking, agreed by reviewers)

- **F-02 / design-pro F3:** the selected record-section tab is a filled jade pill. Use DESIGN §6.5's underline, as the game bar does.
- **F-03:** remove the purchase stepper (1 Choose … 4 Pay) from the order record. Only the order tracker remains.
- **F-04:** package page composition per the art director: the h1 and the climb ladder on the left, a sticky price card with one primary on the right, and the delivery form under "What's included". This works with P-1's ladder.
- **F-05:** the boosting FAQ is repeated on shop, accounts and news. Show the FAQ there only when the catalog has entries for that page's service; otherwise show none on those pages. The hub and How it works keep the full FAQ. Display only, no API change.
- **F-07:** the admin rail surface stops at the first screen (also at 768), and a stray band sits above the footer.
- **F-08 / design-pro F6:** admin Overview tiles truncate to identical labels. Let titles wrap to two lines, with the distinguishing part first.
- **F-16:** count badges cover their icons on the collapsed admin rail at 768.
- **P3s (fix where small, otherwise list them as notes):** art director F-09 to F-15; design-pro F4 (configurator completion fields split across rows), F5 (phone "Save to favorites" above the task) and F8 (copy).
- **Fixture:** the wallet-funding `expires_at` is `iso(-0.25)` in `env/mock-api/private.mjs:362`, so "This wallet check expired" shows on every payment step. Make it valid relative to the fixture's start. This is the review environment only, not product code.

## Process

B and A fix in source and prove everything on private builds (B: 5431–5433). For proposal acceptance, also give screenshots at 390, 768, 1024 and 1440 with motion on and off. Report to the coordinator before writing `frontend/build`. Then the coordinator clears build 27, restarts the review servers and sends round 24 to all seven reviewers and A.
