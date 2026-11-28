# Conversation attachment controls

All browser runs use local review fixtures with a fresh context per role, viewport and opening order. The browser sends input through Chromium. Phone taps are emulated. Draft text, status and assignment changes in the scenarios stay unsent.

## Build 19 baseline

On the fixed admin host at port 5302, the original reviewer’s geometry and scroll procedure reproduced both symptoms on order `fa29eecc…0011`. At 390 × 844, zero of 65 target points reached Image limits. At 1024 × 768, 25 points reached it, with its centre blocked. Both widths could operate the control after closing triage. The original evidence script was copied into this folder and given the separate `w3b.localhost` origin and output directory. Run from the repository root.

```sh
node docs/redesign/review-2026-11-15/implementation/R17-B/checks/conversation/baseline-geometry.mjs
```

The command exited 0 after recording the obstruction. [Raw trace](build19-original.log) · [Phone screenshot](build19-original-geometry/390-both-open.png) · [Desktop screenshot](build19-original-geometry/1024-both-open.png)

## Browser-only stylesheet diagnostics

The first diagnostic placed attachments below the toolbar while triage was open. Six of 20 journeys passed. Standalone admin support at 1024 still intercepted 40 of the 65 points. Twelve customer and booster journeys also failed a probe assumption that those roles offer the staff-only Image limits disclosure. The second version preserved enough message-history height to contain the triage panel and tested those roles’ actual Choose image control. Both opening orders then passed in all 40 journeys across the five surfaces and four widths. These diagnostics used an injected stylesheet and an isolated browser context with CSP bypass enabled. The candidate and official checks run the actual served CSS with the browser's CSP enforcement in place.

[First diagnostic output](diagnostic1.jsonl) · [First CSS](diagnostic1.css) · [Second diagnostic output](diagnostic2.jsonl) · [Second CSS](diagnostic2.css)

## Source verification

The changed shared stylesheet and persistent Playwright chat regression passed Prettier, Stylelint and ESLint for their respective file types. Four Vitest files passed 51 tests. The new persistent regression exercises both disclosure opening orders and uses ordinary Playwright pointer clicks. Its persisted-backend suite is separate from the local fixture runs.

```sh
cd frontend
npx --no-install prettier --check app/support/chat.css tests/e2e/chat-ux-fixtures.ts
npx --no-install stylelint app/support/chat.css --max-warnings 0
npx --no-install eslint tests/e2e/chat-ux-fixtures.ts --max-warnings 0
npx --no-install vitest run app/support/composer.test.tsx app/support/thread.test.tsx app/support/thread-status.test.tsx app/media/attachment-validation.test.tsx
```

[Format check](source-format.log) · [Stylelint](source-stylelint.log) · [ESLint](source-eslint.log) · [Vitest](source-tests.log)

## Served scratch candidate

The 5411/5412/5413 candidate passed 28 admin journeys across the order and standalone support at 390, 600, 601, 767, 768, 1024 and 1440 px. All 65 sampled points on Image limits hit the target on each run. Both a normal pointer/tap and Space/Enter opened and closed it. With both disclosures still open, the composer, file picker, assignment and status controls remained reachable. Escape closed each panel and returned focus to its own trigger. Public and internal drafts stayed separate. On the adjacent Request & decisions section, the phone lock hid the financial decision at 390 and 767 with its notice visible. The decision was available at 768.

There were also 24 passing customer and booster journeys at the four brief widths. Those roles have a file chooser and no staff-only Image limits, assignment or status editor. Both runner processes exited 0. [Staff journeys](scratch-staff.jsonl) · [Customer and booster journeys](scratch-consumers.jsonl) · [1024 px capture](scratch/admin-order-1024-limits-open.png)

The earlier adjacent-width browser-only diagnostic included a platform-specific assumption that End would always select another native option. Eight journeys passed and twelve stopped on that assertion. The served run explicitly selected an available alternate option. Keyboard coverage for Image limits, status and focus return remained in the scenario. [Original adjacent diagnostic](adjacent-diagnostic.jsonl)

The served commands below were run from the repository root. Each was redirected to the corresponding JSONL and stderr files in this evidence folder.

```sh
evidence=docs/redesign/review-2026-11-15/implementation/R17-B/checks/conversation
node "$evidence/check.mjs" 5411,5412,5413 admin-order,admin-support 390,600,601,767,768,1024,1440 "$evidence/scratch"
node "$evidence/check.mjs" 5411,5412,5413 customer-order,customer-support,booster-order 390,768,1024,1440 "$evidence/scratch"
```

## Official build 20

**W3 PASS.** The refreshed local fixture at 8100 and the official storefront, admin and booster hosts on 5401, 5402 and 5403 passed all 52 journeys. Evidence capture ran 22:17:31–22:17:58 Tehran. The original order and the standalone support thread each passed both opening orders at seven widths. The centre and every one of the 65 sampled points on Image limits reached the control in all 28 staff journeys. Touch, mouse and keyboard opened and closed it. Focus returned to the correct trigger after Escape. The live composer, file picker, status and assignment controls remained accessible with both panels open. Each staff run changed an unsaved assignment and status selection and retained the two separate reply/note drafts.

All 24 customer and booster journeys passed with their own controls. The order decision editor stayed hidden at 390 and 767 with its larger-screen notice, and reappeared at 768. No page exceptions or observed message, upload or triage submissions occurred. Both processes exited 0. The same two served commands shown above used the official port triplet and `build20` output directory. These local Chromium runs include emulated touch. Physical hardware and human assistive-technology testing remain separate.

[Staff journey results](build20-staff.jsonl) · [Customer and booster journey results](build20-consumers.jsonl) · [Phone capture](build20/admin-order-390-limits-open.png) · [1024 px capture](build20/admin-order-1024-limits-open.png)
