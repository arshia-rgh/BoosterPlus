# threejs · review round 9 · round-8 fixes, BT-09 round 1, BT-10a (build 11)

20 November 2026, 14:22–15:05 Tehran. Reviewer: threejs. Read-only review.

**Build.** The asset fingerprint on 5301 and 5304 is `39a4199c4c8b…`, the same as A's build-11 runs.

**Servers.** All on `threejs.localhost`:

| Port | App | Signed in as |
|---|---|---|
| 5301 | storefront | `maya` |
| 5302 | admin (`/admin/…`) | `owner` |
| 5303 | booster (`/booster/…`) | `booster` |
| 5304 | moments | `maya` |

Sign-ins went through `/api/v1/__review/signin`. I never called `__review/reset`.

**How motion was measured.** Headless Chromium on the real GPU, "headless GPU (checks passed)". Every motion run first records the four `environment.md` §6 checks on its own page:
- renderer `ANGLE Metal Renderer: Apple M4 Pro`;
- rAF 121–122 in 2 s;
- `document.timeline` +1,000 ms;
- the test IntersectionObserver fired;
- `visible`.

All runs passed.

**Evidence.** Probes and output are in `threejs/screenshots/r9/`:
- moments: `moment.mjs` (per-frame log), `cast.mjs` (screencast pixel count), `nudge.mjs` (scroll mid-fill);
- staff apps: `staff.mjs` (R-019 sweep), `bt09.mjs`, `bt09b.mjs`, `ret.mjs`, `cat390.mjs`, `misc9.mjs`;
- motion setting: `motionset.mjs`;
- round-8 fixes: `f67.mjs`;
- A's scripts as run: `check-scene-*-as-run-11.mjs`.

## 1. Round-8 fixes I raised

| # | Verdict | Evidence |
|---|---|---|
| **A1** Done check flash (my F-1) | **PASS** | **Screencast:** I re-ran my round-8 screencast, 4 runs at each of 1440 × 900, 1280 × 800, 768 × 1100, 390 × 1100 and 1440 × 1100 with reduced motion (20 runs). In none is the check lit and then unlit. It first lights at 693–744 ms, which is the end of the 600 ms fill, or at 108–124 ms under reduced motion (`cast-*.json`).<br>**Frame logs** at 1440 × 900, 1024 × 768, 1440 × 360, 390 × 844 and reduced motion: the check is 0 in every frame until the fill ends. The ladder starts collapsed at Legend in its first frame and fills once, 130 → 730 ms (`c-*.json`). |
| **A2** partly watched moment (my F-2) | **PASS**, with note N-1 | **My round-8 repro, completed, 1440 × 500** (`c-below.json`):<ul><li>a 300 ms full view starts the fill (4630 ms);</li><li>scrolling away removes `data-moment-seen` (4980 ms), and the ladder is reset to empty while off-screen;</li><li>on return the fill restarts from 0 (6230 → 6780 ms);</li><li>the flag is written only then. At 30% in view, and after the brief view, no flag.</li></ul>**Payment, mid-fill nudge** (`nudge-payment_*.json`):<ul><li>with 70% of the "Paid" step left in view, the fill continues and the flag is written;</li><li>at 40%, it is un-seen and replays from 0 on return.</li></ul>**Completed, at 90% and 60% of the target:** the fill continues and the flag is written after a full view. |
| **F6** leave prompt (my F-3) | **PASS** | At 1440, 768 and 390, `/sell/new`, after typing, then "← Selling" with Enter:<ul><li>**The dialog:** a modal `<dialog role=alertdialog>`, with `aria-labelledby` and `aria-describedby`. Focus is on the h2 "Leave without saving these changes?".</li><li>**The buttons:** "Stay" is the one jade primary. "Leave without saving" is transparent with rose text.</li><li>**The body** is muted (rgb 169 189 177): "Your saved draft stays. Changes since your last save are lost."</li><li>**Escape** closes it, keeps the page and the typed value, and returns focus to "← Selling".</li><li>**Tab** stays in the dialog (Stay → Leave → browser chrome → Stay).</li><li>**Leaving** goes to `/sell`.</li><li>"← Selling" sits above the h1.</li></ul>Files: `f6-leave-*.png`. |
| **F7** `/games` count (my F-4) | **PASS** | **Now** (after the 14:00 stale time): no count in the first HTML or on the client at 1440, 768 and 390.<br>**With the browser clock pinned to 13:30:** "Shop 10+ items" renders on one line. The first HTML has none, since the server's clock is already past `stale_at`, as expected.<br>**Layout:** every service label is on one line. At 390 the row is 127 px with "Open" hidden; at 768 and 1440 it is 120 px with "Open" shown. No sideways scroll (`f7-games-*.png`). |

I didn't raise F1–F5 or F8, so I didn't re-check them in depth.

## 2. BT-09: staff apps

| Item | Verdict | Evidence |
|---|---|---|
| **R-019** no 3D or decorative motion | **PASS**, with note N-2 | **Sweep:** all 28 admin routes and 9 booster routes, at 1440 × 900 and 390 × 844 (`staff.mjs`; headless GPU, checks passed):<ul><li>0 canvases;</li><li>0 WebGL `getContext` calls;</li><li>0 `<video>`;</li><li>0 requests for `three`, `scene-*`, `medallion`, `moment-*`, `host-*`, posters or model and video files, out of 1,434 and 438 requests.</li></ul>**Admin:** 0 running animations at 0.3 s and at 3 s.<br>**Booster:** one, the storefront header's scroll-linked `header-edge`. It is a border colour following scroll for 8 px, not decorative motion.<br>**Booster record:** a `role=progressbar` "Reported progress" at 60 and no rank ladder (`bt09-booster-order-1440.png`). |
| **R-082** sidebar | **PASS** | **Groups:** six (Work, People, Money, Catalog & shop, Content, System), each header 32 px. Only Work is expanded on `/admin/orders`.<br>**Items:** 36 px tall.<br>**⌘K** focuses "Find a module". |
| **R-083** `/admin` | **PASS**, with note N-3 | **Headings:** no "Operations overview" h2; it is a link.<br>**Figure tiles:** whole links, with the full text in `title` (for example "Customer withdrawals: 8. Processing · oldest 0 min ago, USD 64.00 held.").<br>**Failing tasks:** one `.ops-alert`, "5 background tasks need attention".<br>**Session times:** absolute, with a weekday ("Thu 12 Nov, 17:40").<br>**Quiet queues disclosure:** none on the fixture, so not testable. |
| **R-084** `/admin/content` | **PASS** | The h1 comes first, then the editor choice (Homepage / Activity and availability / Account terms / Deletion retention). One primary, "Save private draft". |
| **R-085** finance | **PASS** | Filter chips ("Needs attention", "All attempts"). No customer phrases ("your order", "your wallet", "you paid", "Your turn") found. |
| **R-086** reports | **PASS** | One "Apply" (the only primary). |
| **R-087** catalog | **PASS** | Games are in a table, with one primary ("Create draft"). |
| **R-088** phones read-only | **FAIL (minor), F-1** | At 390, `/admin/content`, `/admin/discounts/new` and the news editor show "Editing needs a larger screen" with 0 inputs.<br>`/admin/catalog` shows the notice but still renders the "Create a game draft" form below the list, with two inputs (disabled and read-only) and a disabled "Create draft". |
| **R-089 / R-091** card lists | **FAIL (minor), F-2** | **What passes:**<ul><li>Below 1024 (390 and 768), `/admin/orders` is a 24-card list with the table hidden.</li><li>Status words don't truncate.</li><li>No sideways scroll.</li><li>The table returns at 1024.</li></ul>**What fails:** each card holds **3 links** ("Order fa29eecc", "Check payment" and "Customer's orders"), against the brief's "one link per card". |
| **R-090** `/admin/orders` | **PASS**, with note N-4 | No inner scroll box. The header cells are `position: sticky; top: 64px` and stay at 64 after scrolling (1440).<br>References are in Geist Mono.<br>**Return to the list:** the row comes back into view, but at the bottom edge (1440: before y 467, after y 860–900 of 900; 1280: 754–800 of 800), and focus is not returned to the row (`ret.mjs`).<br>I didn't check the tooltip and copy on references. |
| **R-092** staff records | **FAIL (minor), F-3** for admin; booster PASS | **Admin record, status twice:**<ul><li>`…0016`: the "Completed" pill, plus a "Finished" chip in the status banner;</li><li>`…0015`: "Expired" plus "Closed".</li></ul>This is the same repetition fixed on the customer record in round 8 (F3) (`bt09-admin-order-1440.png`, `bt09b-admin-record-1440.png`).<br>**Revision:** not in either header.<br>**Selected section:** starts at about y 470, so about 430 px shows at 1440 × 900.<br>**Booster record:** "In progress" pill, plus a "Your turn" chip, which names a turn and is allowed. |
| **R-093** booster cards | **PASS** | One link per card, with no raw `rank_boost`.<br>**Pay:** plain champagne text (rgb 232 201 138) with no background, not a link, at 1440, 1199 and 390. |
| **R-094** `/booster` | **PASS** | **Columns:** two at 1440, within 1,072 px (work x 304, w 699; rail x 1027). One column at 1199 and 390.<br>**Next session:** one block.<br>**"Response needed":** not present on the fixture, so its amber can't be checked. |
| **R-095** calendar | **PASS** | "Remove window" is 40 px, transparent, rose text. It opens a `role=alertdialog` popover with focus on "Keep".<br>**Escape** closes it and returns focus to "Remove window". **Tab** twice closes it.<br>I didn't check a click outside. |
| **R-096** wallet and earnings | **PASS** | **One line per figure:**<ul><li>"Ready to withdraw";</li><li>"Held until your withdrawal is sent";</li><li>"Agreed pay, added when staff release it".</li></ul>**"How pay works":** a button disclosure.<br>**Text matches the rules:** agreed net pay, a separate staff release, an immediate hold on withdrawal, the hold released on failure, and final pay set by staff up to the agreed amount, with the amount and reason.<br>**Fixture note:** one earnings row reads "USD 32.00 proposed net" beside "Agreed · awaiting work review". |

## 3. BT-10a: retired scenes and the motion setting

| Item | Verdict | Evidence |
|---|---|---|
| No "Animated scenes" in the footer | **PASS** | It isn't on `/` for either device setting. |
| The control | **PASS** | `/account/preferences` and `/booster/account/preferences` have a "Motion" fieldset with "Follow device" (the default, checked) and "Reduce motion". |
| Applies at once, persists, can only reduce, device wins | **PASS** | **Applies at once:** choosing "Reduce motion" sets `html[data-motion=reduce]` and `--dur-*` to 0.01 ms in the same frame, and stores `playora.motion=reduce`. There is no reload, and the "Save preferences" button isn't needed.<br>**Persists:** it survives a reload.<br>**Follow device:** clears it.<br>**Device wins:** with the device set to reduce, "Follow device" still gives `data-motion=reduce`.<br>**Booster:** the same on 5303. |
| The setting reduces all motion | **FAIL (P2), F-4** | See below. Anything that bypasses the motion tokens still follows only the device. |
| No 3D anywhere (A's lifecycle) | see §5 | |

## 4. FAILs

### F-4 · "Reduce motion" leaves motion that only the device setting stops (P2, BT-10a)

**What happens.** The setting zeroes the `--dur-*` tokens through `html[data-motion=reduce]`. Several motions don't use the tokens; they are switched off only by `@media (prefers-reduced-motion)` or `matchMedia(...)`. So a customer who chooses "Reduce motion" on a device without that preference still gets them, which breaks "Reduce motion" as a setting.

**Repro.** Headless GPU, checks passed; `motionset.mjs`, `motionset.json`. On 5301 at 1440 × 900, device `no-preference`, signed in as Maya:
1. `/account/preferences` → "Reduce motion" (`data-motion=reduce` confirmed).
2. Then:

| Motion | With the setting on | With the device set to reduce (same steps) |
|---|---|---|
| `/games/mobile-legends/accounts` → "Wanted accounts ↓" | Smooth-scrolls: `scrollY` goes 0, 2, 10, 24, 49, 87 … 1344 over 37 distinct frames | Jumps at once (1 distinct value) |
| Account detail `acc…0100` → "Open picture 1 in viewer" | `.media-viewer` and `.media-viewer-item` animate `media-viewer-fade 0.15s`; the zoom transition is `0.12s` | `animation: none` and `transition: 0s` |
| Any storefront or booster page | `header-edge` scroll animation still runs | Not created |

**Found in source, not seen in the browser** (no loader appeared on the fixture):
- `ui/loading.css`: `playora-loading-orbit 2.8s linear infinite`, stopped only by the media query;
- `support/thread.tsx`: `toBottom` smooth scroll, gated by `matchMedia` only.

**Other device-only gates:**
- `experience.css` (whole-subtree `animation/transition: none`);
- `admin.css` (the same for `.admin-app`; the admin build has no preferences control);
- `immersive-card.css`;
- `list-rows.css`;
- `chat.css`;
- `sell.css`;
- `order-workspace.css` (×2);
- `media/slot.css`;
- `styles.css` (`scroll-behavior`).

Most of these use token durations already, so the setting covers them. The ones with literal durations or JS smooth scroll don't.

**Screenshot:** this is about motion over time rather than a still frame, so the evidence is the frame series in `motionset.json`.

**Fix.**
- In CSS, pair every `@media (prefers-reduced-motion: reduce)` block with the same rules under `html[data-motion="reduce"]`. `aperture.css` already does this for view transitions.
- Better, move the literal durations (`2.8s`, `150ms`, `120ms`) onto tokens or token multiples.
- Gate `header-edge` on `html:not([data-motion="reduce"])` as well.
- In JS, replace `matchMedia("(prefers-reduced-motion: reduce)")` in `resale/wanted.tsx` and `support/thread.tsx` with A's `motionReduced()` (or `useMotionPreference()`), which already combines both.

A grep for `prefers-reduced-motion` outside `ui/motion.ts` and `ui/reduced-motion.ts` would keep this from coming back.

### F-1 · `/admin/catalog` renders an editor form on phones (minor, R-088)

**Repro.** 5302 as owner, `/admin/catalog`, 390 × 844.

**What happens.** Below the read-only notice and the game list, the "Create a game draft" form is rendered with "New game name" and "New game slug" (disabled, dashed) and a disabled "Create draft" (`cat390-newgame.png`).

R-088 says no inputs are rendered below 768. The other editors I checked (content, discounts/new, news editor) render none.

**Fix.** Don't render `form.catalog-create` under the phone lock, as the other editors already do.

### F-2 · Admin order cards below 1024 hold three links (minor, R-089 / R-091)

**Repro.** 5302 `/admin/orders` at 390 × 844 and 768 × 1024. Each card contains:
- "Order fa29eecc" → the record;
- "Check payment" → `?section=payment`;
- "Customer's orders" → a filtered list.

The brief asks for one link per card (`bt09b-admin-orders-390.png`).

**Fix.** Make the card one link to the record. The next action is on the record's banner already. If the owner wants the shortcuts, put them in a single "More" menu, or document the exception in the brief.

### F-3 · Admin record repeats its status in the banner chip (minor, R-092)

**Repro.** 5302 at 1440 × 900:
- `/admin/orders/60860a64-…0016`: the "Completed" pill, plus a "Finished" chip;
- `/admin/orders/48ca9bc5-…0015`: "Expired" plus "Closed".

Files: `bt09-admin-order-1440.png`, `bt09b-admin-record-1440.png`.

**Fix.** Apply round 8's F3 rule to the staff banner: show the chip only when it names a turn.

## 5. A's checks on my hostname

Run on `http://threejs.localhost:5304` (fixture 8101, restarted at 13:42), from 14:38 to 14:42 Tehran, using A's working copies, copied as `r9/check-scene-*-as-run-11.mjs`. Logs: `r9/lifecycle-5304.log` and `money-5304.log`.

| Check | Result |
|---|---|
| **Lifecycle** | **PASS** (exit 0).<ul><li>14 cold routes requested no scene chunk, including `/account`, `/orders` and both moment records.</li><li>3 rounds of click hops ran.</li><li>After the keep-alive: 0 canvases, 0 contexts created, 0 lost ("no 3D anywhere").</li></ul> |
| **Money** | **PASS** (exit 0). 30 capture sets, all with 0 changed frames: every featured row, plus the order amounts while "payment moment playing" at 1024 × 900, 1440 × 900 and 1440 × 1200.<br>The completed moment plays, with no amounts in Progress. |
| **My own** | **R-019 sweep:** 0 scene requests in the staff apps.<br>**Frame logs:** the moment amounts are unchanged text in every frame. |

## Notes (not FAILs)

- **N-1, payment reset in view.**
  - Payment counts as "in view" at half the "Paid" step.
  - At 40% in view mid-fill, the segment snaps back to empty while part of it is still on screen (`nudge-payment_0.4_*.json`, 2748 → 2764 ms), then refills on return.
  - It needs the customer to be scrolling it out, so it's acceptable.
  - A softer rule would leave a fill that has started alone until the step is fully out of view, and only refuse the flag.
- **N-2, header-edge.**
  - A scroll-linked border colour, not decorative.
  - It does ignore the motion setting (part of F-4).
- **N-3, fixture dates on `/admin`.** "Next confirmed sessions · In the next 24 hours" lists 4–12 November. That's fixture data, not code.
- **N-4, R-090 return.**
  - The row comes back on the bottom edge, and focus stays on `body`.
  - Centre it (`block: "center"`) and focus its link, so a keyboard user keeps their place.
- **N-5, D17 respected.** I don't fail the one-rank completed fill (about 31 px visible).

## One line per item

- A1 Done check flash: PASS (20 screencast runs, 5 sizes, none)
- A2 partly watched moment: PASS (fill restarts from 0; flag only after a full fill). Note N-1: the payment segment resets while 40% visible.
- F6 leave prompt: PASS
- F7 `/games` count: PASS
- R-019 no 3D or decorative motion in the staff apps: PASS (0 canvases, 0 GL calls, 0 scene requests, 0 decorative animations; booster record uses a progress bar)
- R-082 sidebar: PASS
- R-083 `/admin`: PASS (quiet-queue disclosure not testable on the fixture)
- R-084, R-085, R-086, R-087: PASS
- R-088 phones read-only: FAIL (minor, F-1): `/admin/catalog` renders the disabled create form on phones
- R-089 / R-091 card lists: FAIL (minor, F-2): three links per card
- R-090 `/admin/orders`: PASS. Note N-4: the row comes back on the bottom edge, with no focus return.
- R-092 staff records: FAIL (minor, F-3): the admin banner chip repeats the status. Booster: PASS.
- R-093, R-094, R-095, R-096: PASS ("Response needed" amber not present on the fixture)
- BT-10a footer control removed, setting applies at once, persists and device wins: PASS
- BT-10a setting reduces all motion: FAIL (P2, F-4): smooth scroll, the media viewer fade and zoom, header-edge, and (in source) the loader ring and the chat scroll follow only the device
- A's lifecycle and money: PASS
