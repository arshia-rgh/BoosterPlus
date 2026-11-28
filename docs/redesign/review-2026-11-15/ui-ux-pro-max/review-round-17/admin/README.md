# Admin and review-record checks for round 17

Run from the repository root. The offline inventory reads the route configuration, module registry, round-14 record-link observations and the completed round-16 phone scan. It makes no requests. All 44 registered admin page patterns have a concrete candidate path in the 276 starting URLs. The 27 sidebar links and 24 order records are included.

```sh
admin_runner=docs/redesign/review-2026-11-15/ui-ux-pro-max/review-round-17/admin/runner.mjs
node "$admin_runner" --dry
```

After the coordinator verifies build 20, run the following against the designated reviewer origin. Pass a fresh attempt name on every retry. An optional third argument selects widths, for example `390,1024`. Set `ADMIN_MANIFEST` to the coordinator’s verified admin hash to check each admin document loaded through the shared navigation helper.

```sh
node "$admin_runner" reopened attempt1
node "$admin_runner" sidebar attempt1
node "$admin_runner" inventory attempt1
node "$admin_runner" states attempt1
node frontend/scripts/check-admin-phone-lock.mjs http://uxpro.localhost:5302
```

| Mode | Evidence |
| --- | --- |
| Reopened | W1 uses Maya on port 5301 and the owner on 5302. A browser-local held read exposes the pending header. One 503 is followed by a keyboard retry. A real return click verifies the destination filter on a direct visit and after opening a row from the published filter. W2 captures the fixture values, each money text range, surrounding colour, number style, and before/after disclosure geometry. W3 exercises both panel orders on support and order conversations, maps 65 hit-test points and activates the actual target. It also tests Escape or Close attachments, focus return, triage and composer access. The 390-px context uses touch, mouse and keyboard. Larger widths use mouse and keyboard. Separate contexts check the system and Playora reduced-motion settings. |
| Sidebar | Open every group and take each of the 27 module links with a keyboard. Record each link’s centre-point pointer reach, active module and focus. On compact widths, check the menu sheet and Escape focus return. At wider widths, toggle the collapsed sidebar. |
| Inventory | Visit the existing fixture routes and discover fresh record, finance and view tabs from the candidate. Capture headings, selected sections, visible phone edit regions, overflow and application errors. Keep module screenshots at 390 and 1440. Review the named errors and screenshots before assigning a verdict. |
| States | Sample the order list under each fixture session’s rich, slow, empty and error scenario. A separate context owns each scenario. Record the visible rows, headings, notices, overflow and captures. |

The runner writes a fresh mode/attempt directory with raw results. A missing record, disabled control or changed selector requires investigation, and its run stays in place. The standalone phone-lock command writes to stdout and should be captured in a fresh log in this folder. Conversations may open and acknowledge reads automatically. The probes do not submit a financial or moderation decision. Chromium viewport and touch emulation supply 2D evidence. Physical devices, human assistive technology and GPU motion require separate evidence.
