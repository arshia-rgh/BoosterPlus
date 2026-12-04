# Unslop review, round 16 · build 19

**AGREE. V1–V6 pass.** The admin phone lock holds after the editors are expanded. The two editable views each have one primary action, and all five phone alerts keep their timestamps intact. The order, review and seller cold-load measurements all returned zero CLS. One nonblocking P3 remains on the booster pay record. A separate fixture inconsistency affects the wording on one seller Overview.

## Review conditions

The coordinator verified build 19 at 19:23 Tehran on 23 November 2026. We used fresh Maya and owner sign-ins on `unslop.localhost`, storefront port 5301 and admin port 5302. Browser observations captured the served storefront manifest `a791e17c` and admin manifest `d276378e`. Headless Chromium 153.0.8010.12 ran at 390 × 844 with touch emulation and DPR 2, 768 × 1024 and 1024 × 768 at DPR 1, and 1440 × 900 at DPR 2. All device results are emulated. Motion observations cover the two-dimensional records, keyboard interactions, and the device and application Reduce motion settings. [Brief](../implementation/round-brief-16.md) · [Control observations](screenshots/r16/controls/attempt1/observations.jsonl) · [Seller observations](screenshots/r16/seller-content-2/rows.jsonl)

## V1 · Admin phone editors · PASS

Each of nine orders offered seven sections. We opened every section at all four widths, including its visible disclosures and nested toggles. With the booster pay record, both seller agreements and the support conversation, this covered **268 distinct normal-mode views**. The 165 initial and expanded phone states exposed no financial or decision editor. No view had horizontal page overflow. [Route results](screenshots/r16/editors/attempt2/routes.jsonl) · [Focused recheck](screenshots/r16/editors/focused/routes.jsonl)

| Record | At 390 px | At 768, 1024 and 1440 px |
| --- | --- | --- |
| Payment & cases on `3cd72184`, `1b7f17f9`, `60860a64` | The case state and larger-screen notice were readable. Refunds showed no pending proposal, 12.00 USD and 8.00 USD respectively. The case decision, reply and refund submit controls stayed hidden. | Opening the disclosures exposed the case reply and decision, refund amount and proposal terms. |
| Booster pay `5eed1405` | Agreed pay remained readable at USD 24.00. | Enter opened Change pay offer. Tab reached New pay (USD). |
| Sale agreements `e6aeee9b` and `6008cc5b` | Amounts and previous terms stayed readable when expanded. | The first record exposed Propose exact seller terms and its fields. The second had previous offers only. |
| Order Messages and support thread `e8c451fd` | Details & actions exposed enabled conversation-status and assignment controls. | The same controls remained usable. |

The implementation's extended 267-route scan recorded five failures on build 18 and passed on build 19. Our independent build 19 sweep and expansion results are above. [Build 18 scan](../implementation/R16-B/checks/source/phone-lock-build18-host5302-attempt2.log) · [Build 19 scan](../implementation/R16-B/checks/build19/phone-lock.log) · [Screenshots and keyboard results](screenshots/r16/editors/observations.md)

## V2 · Primary actions · PASS

| Width | Account listing, Listing details | Order, Request & decisions |
| --- | --- | --- |
| 390 | Zero editing primaries, consistent with the phone lock | Zero editing primaries |
| 768, 1024, 1440 | **Save account listing** | **Prepare quote**, including with Cancel this unpaid order expanded |

Add skin group, Mark skin details as not known, Add account characteristic and Continue to listing media all used secondary styling. The seven Remove buttons retained danger text. On the order, Request clarification was secondary. With no explanation, Enter on Reject request focused the explanation field. With an explanation, Enter opened the confirmation and focused its heading. Keep reviewing was the primary action. Escape closed the dialog and returned focus to Reject request. This sequence passed at all three editing widths and under both reduced-motion settings at 1440. [Control counts and focus](screenshots/r16/controls/attempt1/observations.jsonl) · [Listing actions](screenshots/r16/controls/attempt1/Save-account-listing.png) · [Reject confirmation](screenshots/r16/controls/attempt1/reject-dialog.png)

## V3 · Alerts · PASS

At 390 px, all five cards kept “Last sent” and the full timestamp on one line. On the three named cards the phrase moved together to the line below the customer reference. The two unnamed cards also kept it intact. Each glyph of each timestamp shared a line with its label in the normal, device-reduced and preference-reduced captures. [Phone screenshot](screenshots/r16/controls/attempt1/alerts-390.png) · [Glyph coordinates for all five cards](screenshots/r16/controls/attempt1/observations.jsonl)

## V4 · Admin order sections · PASS

We measured all seven offered sections of `3cd72184`, `a211eed5`, `1b7f17f9`, `869e825c`, `cdebd876` and `7d8c169a`. Each cold load used a new authenticated browser context and verified the record, current section and loaded content.

| Width | Cold loads | Highest CLS | Above 0.01 |
| --- | ---: | ---: | ---: |
| 768 | 126 | 0 | 0 |
| 1024 | 133 | 0 | 0 |
| 1440 | 126 | 0 | 0 |

There were **385 loads in 126 cells**, including ten loads of the canonical `3cd72184` Overview at 1024. Chromium reported zero layout-shift entries and zero page errors. [Per-cell table](screenshots/r16/ordercls/attempt-1/matrix.csv) · [Individual loads](screenshots/r16/ordercls/attempt-1/loads.jsonl)

## V5 · Customer and admin review records · PASS

All **40 ordinary cold loads** of review `730280b5` recorded zero CLS, five per role at each of the four widths. Both records rendered their ID and content. Eight separate browser-local held-read, error and keyboard Retry sequences covered pending, failure and recovery. The pending and loaded H1 had the same vertical position. Retry appeared on failure and recovered the correct record. In the simulated customer error, the section moved down 16 px, with a maximum transition CLS of 0.003959. [Cold loads](screenshots/r16/reviews/cold-2.jsonl) · [Header states](screenshots/r16/reviews/states-1.jsonl)

Keyboard navigation from the list placed focus on the record heading. After activating Refresh or Retry, focus briefly fell to the document body. The next Tab resumed locally on the record. [Keyboard observations](screenshots/r16/reviews/focus-1.log) · [Customer error](screenshots/r16/reviews/states-1-maya-390-error.png) · [Loaded customer record](screenshots/r16/reviews/states-1-maya-390-loaded.png)

## V6 · Seller submission Overview · PASS

| Maya record | Cold loads at 768 × 1024 | Highest CLS | Adjacent widths |
| --- | ---: | ---: | --- |
| `6008cc5b` | 15 | 0 | 390 and 1024, one cold load each, both 0 |
| `e6aeee9b` | 10 | 0 | 390 and 1024, one cold load each, both 0 |

All 29 loads displayed the record and Before commercial acceptance with zero horizontal overflow. Submission options opened and closed with Enter at all four widths. Focus stayed on the trigger when it closed. Under both reduced-motion settings at 768 the interaction still worked. Maya’s champagne wallet amount remained USD 65.61 at the same coordinates through the sampled interactions. [Per-load measurements](screenshots/r16/seller-attempt2/loads.jsonl) · [Tablet rendering](screenshots/r16/seller-attempt2/6008cc5b-768-1.png) · [Phone rendering](screenshots/r16/seller-attempt2/e6aeee9b-390-1.png) · [Keyboard and money samples](screenshots/r16/seller-content-2/rows.jsonl)

**Fixture qualification.** On `6008cc5b`, the header read “Awaiting review” while the Overview said “Your account review is approved.” The detail GET supplied `submitted` and the selling-progress GET supplied `Global` as its submission state. A browser-local diagnostic that replaced only that progress field with `submitted` yielded “Your account is in review,” consistent with the header. The UI’s fallback displays affirmative wording for an unrecognised progress state. This fixture establishes that behavior for `Global`. The ordinary CLS results above came from untouched responses. [Two-response comparison](screenshots/r16/seller-state-comparison.log)

## Nonblocking P3 · Booster agreed pay uses body text colour

Open `/admin/finance/booster-earnings/5eed1405-0f9b-4242-8f6f-3b93e26d34a3` and read **Agreed pay** on the facts card. At 390, 768, 1024 and 1440 px the standalone USD 24.00 rendered in body text colour `#EEF3EC`. The design assigns money figures `--money`, champagne `#E8C98A`. The amount and its coordinates stayed stable. Apply the existing money colour to the value. [Observed colour and coordinates](screenshots/r16/editors/facts/data.jsonl) · [Phone](screenshots/r16/editors/facts/5eed1405-390.png) · [Tablet](screenshots/r16/editors/facts/5eed1405-768.png) · [Design specification](../../../../DESIGN.md)

## Evidence qualifications

The first seller, editor and review Chromium launches stopped at the macOS sandbox before navigation. Their separate permitted retries produced the measurements above. The first editor sweep also blocked the fixture’s automatic conversation initialization and read receipts. The focused recheck allowed those operations, then revisited the nine order conversations and support thread at every width. An initial seller keyboard probe looked for “Withdraw submission.” The retry used the rendered label “Withdraw account submission” and only opened and closed its parent disclosure. No financial decision was submitted. [Seller launch](screenshots/r16/seller-attempt1.log) · [Editor launch](screenshots/r16/editors/attempt1.log) · [Review launch](screenshots/r16/reviews/cold-1.log) · [Conversation recheck](screenshots/r16/editors/focused/routes.jsonl) · [Seller selector attempt](screenshots/r16/seller-content-1.log)

**AGREE. No blocking finding.**
