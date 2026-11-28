# X2 · Supplier controls on phones

On frozen build 20, both fixture roles could edit automation at 390 and 767 px. Opening Manage automation revealed an editable percentage and an enabled Save automation. Refresh catalog now, default markup, import, private offer and draft controls were also exposed. The owner saw its purchasing control. The browser blocked every API write. No write was attempted.

The supplier route now uses the admin shell's existing 768 px edit lock. On a phone it retains the game, saved markup, latest run and counts, connection and import status, product lookup, filters, and View products. The desktop automation and offer editors stay mounted across resizes so an unsaved draft can be resumed. The phone scanner opens the supplier disclosures and exercises Manage automation if it is visible.

## Checks

From the repository root, `node docs/redesign/review-2026-11-15/implementation/R17-B/followups/suppliers/supplier-lock.mjs 5402 build20` exited 1 after 10 rows. Four phone rows failed and six rows at or above 768 passed. See `build20.log` and the role-specific screenshots.

From `frontend`, `node_modules/.bin/vitest run --maxWorkers=1 app/admin/shell.test.tsx app/suppliers/automation.test.tsx app/suppliers/library.test.tsx app/suppliers/purchasing.test.tsx app/suppliers/automation-template.test.tsx` exercises the shell, the role-aware automation summary, library access, dialogs and purchasing. The first run had an ambiguous markup selector and a separate timing failure. The second timed out, and the third used a selector that missed nested disclosure text. Those logs are retained. After correcting the selectors, the isolated library suite passed 11/11 in `library-4.log`.

The final focused run passed all 55 tests across all five files with their existing timeouts in `focused-vitest-4.log`.

## Combined candidate 1

On combined candidate 1, `supplier-lock.mjs 5442 scratch1` passed all 10 role/width combinations. At 390 and 767 each staff role could read the saved 15.00% rule, the same four counters as the fixture (19, 3, 16, 15), the product list and its filters. No mutating control was exposed. The enabled desktop editor and refresh were available at 768, 1024 and 1440. For each role, typing an unsaved markup at 768 and narrowing to 390 restored the saved summary. Widening again restored the draft. No API write was attempted. See `scratch1.log` and screenshots.

The expanded `node scripts/check-admin-phone-lock.mjs http://implb-phone-scan.localhost:5442` passed all 268 routes on candidate 1, including the supplier disclosures and pending discount request. See `scratch1-full-phone-lock.log`.

`connection-resize.mjs 5442` passed both roles with Connection settings and Refresh supplier catalog expanded and the dirty markup dialog open at 768. At 390 the dialog suspended, the saved markup and live purchasing status stayed readable, and neither role had Pause or Import. On returning to 768 the unsaved 29.75 input returned. Both roles regained Import and only the owner regained Pause. The controls were inspected without calling the write endpoints. See `scratch1-connection-resize.log`.
