# Customer review preparation for build 20

Run from the repository root after the coordinator confirms the build and the fixtures. No browser results are recorded here. The runner arguments are a suite, a new attempt name and an optional comma-separated width list. Each attempt creates its own evidence directory alongside the scripts. Use a new name for a retry.

```sh
node docs/redesign/review-2026-11-15/unslop/screenshots/r17/customer/runner.mjs pages first
node docs/redesign/review-2026-11-15/unslop/screenshots/r17/customer/runner.mjs interactions first
node docs/redesign/review-2026-11-15/unslop/screenshots/r17/customer/runner.mjs states first
node docs/redesign/review-2026-11-15/unslop/screenshots/r17/customer/runner.mjs moments first
```

| Suite and origin | Candidate evidence to collect |
| --- | --- |
| Pages · 5301 | All six account pages, wallet, favorites, availability, notifications and privacy. Orders, seller workspace, new submission, support inbox and purchase reviews. Follow record links exposed by those lists, seed eleven order IDs, two submissions, the review, a support conversation and the order conversation. Follow each order, review and submission's rendered section links. Record rendered headings, statuses, horizontal overflow, CLS and manifest at all four widths. Capture representative screenshots. |
| Interactions · 5301 | At each width with ordinary motion, device Reduce and saved Reduce, activate the account wallet link and compare the rendered stable cash figure against the fixture balance in minor units. Open and close the active-sessions disclosure and switch the Preferences radio using arrow keys. Open and close seller options and compare both seller status reads on submissions 6008cc5b and e6aeee9b. |
| Review navigation W1 · 5301 | Load review 730280b5 directly and open it with Enter from a list filtered to Published. Hold the exact detail GET, fail it once with 503, count contextual return links, retry with Enter and follow the return link using the keyboard. Check URL, selected list filter, heading and focus. |
| Conversation help W3 · 5301 | Open attachment options in customer order fa29eecc…0011 and support e8c451fd…0001. Hit-test Image limits at three positions, open and close it, check the help copy and focus return from Close attachments, then enter and clear an unsent message. Exercise pointer and keyboard at every width and emulated touch at 390. If Details & actions is present exercise both opening orders. Staff triage and admin phone-lock evidence belongs to the admin reviewer. |
| States · 5301 | Use the fixture's new customer on account, orders, selling, reviews, support and wallet. Separately hold Maya's order list GET, capture pending, inject 503, retry with Enter and confirm record links recover. Ordinary rich observations use unchanged fixture responses. |
| Order moments · 5304 | In fresh Maya contexts use paid order a211eed5/payment, completed boost f188c5f3/progress, and in-progress control 208636ff. Check settled record state, observed API statuses, moment kind, flags, steps, rendered money, and behavior on revisit under all three motion modes. Eligibility depends on the fixture event window. Associate any absent moment with the contemporaneous fixture responses before judging. |

Sizes are 390 × 844 with emulated touch at DPR 2, 768 × 1024 and 1024 × 768 at DPR 1, and 1440 × 900 at DPR 2. Headless Chromium observations establish DOM state, key and pointer operation, and screenshot appearance. The scripts do not qualify GPU frame timing, physical input devices or human assistive technology. They do not send messages, reveal recovery codes, approve seller terms or submit payments.

Every suite records each failed probe and returns nonzero when it has failures. Verify screenshots and read the observation rows before assigning any verdict. An assertion or selector failure requires a diagnostic and a separately named retry.
