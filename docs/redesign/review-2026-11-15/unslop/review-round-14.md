# Unslop: implementation review, round 14 (build 17)

Scope, from `implementation/round-brief-14.md`:

- Part 1: M1–M6 against `round-13-fixes.md`, including "Added for build 17";
- Part 2: regressions on the surfaces those fixes touch.

An earlier start on this round stopped at the usage limit before anything was checked. Everything below was run fresh on 23 November.

## How it was checked

- **Servers:** `unslop.localhost`: 5301, 5302, 5303 and 5304 all answered 200 on build 17. Nothing had been restarted since 04:27.
- **Sign-ins:** maya, owner and booster, through the review shortcut.
- **Browser:** headless Chromium, with each cold load in a fresh context. Nothing in this round needed live 3D or GPU evidence.
- **Viewports:** 1440×900 at DPR 2, 1024×768, 768×1024, and 390×844 (phone emulation, DPR 2).
- **Focus:** for each record, a list link is clicked, or focused and Enter pressed. Then `document.activeElement` is read against the single visible h1.
- **Reduced motion:** the device setting and the Preferences setting (`playora.motion=reduce`), both run on the M1 paths.
- **Screenshots:** `screenshots/r14/`.

## Part 1

| Item | Verdict |
|---|---|
| M1 admin route focus | **PASS** |
| M2 account listing and shop product CLS | **PASS** |
| M3 review h1 reference | **PASS** |
| M4 quoted order and seller offer money | **PASS** |
| M5 package names on booster and admin surfaces | **PASS** |
| M6 alerts customer name | **PASS** |

### M1: PASS (closes my R1)

**Records.** At 1440 and 390, each record was opened by click and again by Enter: 36 opens in all. Every time, `document.activeElement` is the one visible h1.

| Record | h1 with focus | Document title |
|---|---|---|
| order | "Mythical Glory 60★ · 4 Legend skins" | "… — PLAYORA" |
| account listing | "Account listing 5eed3820" | — |
| shop product | "Product 5eed7dc7" | — |
| news article | "Article 5eed8606" | — |
| submission | "Account sale 6008cc5b" | — |
| review | "Review 730280b5" | — |
| discount | "Season 38 launch" | — |
| seller discount request (reachable from `?tab=requests`) | "Legend V to Mythic boost" | — |
| support conversation | "Order Mythic to Honor — schedule for tonight" | — |

**List to list.** Orders → Messages, Orders → Calendar and Calendar → Orders. At 1440 these go through the sidebar; at 390, through the menu sheet. Each lands focus on the new page's h1 (`m1-sheet-to-messages-390.png`).

**Reduced motion.** With the device setting and with the Preferences setting, at 1440 and 390, the order and review records still focus their h1. `html[data-motion="reduce"]`, with 0 running animations.

**The sign-out boundary.**

- **Signed out mid-session:** signed in as owner on `/admin/orders`, then the fixture session was reset, then Calendar was clicked.
  - The next sampled frame is already `/admin/login`, "Sign in to PLAYORA Admin".
  - There is no shell, sidebar or staff name (`m1-after-signout-1440.png`).
  - The 150 ms sampling caught no frame of held chrome over the sign-in page.
- **Customer session on admin:** going straight to `/admin/login` shows no staff chrome.

**Unchanged elsewhere.** The booster assignment (`/booster/orders/…0004`), a customer order and a customer review still focus their h1 at 1440 and 390.

**B's notes.**

- **No hand-off from `<body>`, and `AccountRouteFocus` kept:** accepted. With the shell no longer remounting, focus is never on `<body>` when the record arrives, so the hand-off I proposed isn't needed. B's point that a hand-off from `<body>` would steal focus after a click on empty space is right.
- **Shell chrome held in memory during a pending read:** accepted.
  - The cached chrome is held in memory only, and only for the same tab.
  - Page data still waits for the read.
  - A settled unauthorized read clears it; the signed-out and customer runs above show nothing leaking.

### M2: PASS

Cold-load CLS, two loads per width:

| Route | 1440 | 1024 | 768 | 390 |
|---|---|---|---|---|
| `/admin/accounts/5eed3820…?section=details` | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/shop/5eed7dc7…` | 0/0 | 0/0 | 0/0 | 0/0 |
| `/admin/catalog` | 0/0 | 0/0 | 0/0 | 0/0 |

The catalog list is the start of the package editors.

### M3: PASS

On admin `/admin/reviews/730280b5…` and customer `/reviews/730280b5…`, at 1440 and 390:

- the h1 reads "Review 730280b5";
- its accessible name keeps the full ID;
- the full ID is in the meta line, in Geist Mono;
- the document title is "Review 730280b5 — PLAYORA";
- nothing scrolls sideways (`m3-review-*.png`).

### M4: PASS

- **Customer `…0002` Overview:** "USD 62.50" in `.package-price` is `rgb(232, 201, 138)` at 1440 and 390 (`m4-cust-0002-*.png`).
- **Admin `…0002`, Quote tab:** the same value in the same champagne.
- **Seller offers:** every seller offer headline on all seven admin and seven seller submission records is champagne.
- **Values:** unchanged. Amounts inside sentences ("Rank climb: USD 62.50", "Revision 1 · Issued · USD 62.50") stay body colour, as the rule says.
- **Fixture, not a defect:** the offers' "1299 USD · bsc" beside "Account base price USD 35.50" and "Exact crypto you receive: Standard USD" are random fixture fields (`environment.md` §5).

### M5: PASS

At 1440 and 390:

| Surface | Package `…0004` (208636ff) | Custom `…0005` (a211eed5) |
|---|---|---|
| booster Today | "Mythic to Honor · 25-star climb · account play" | "Custom rank boost" |
| booster assignment record | same package name | same |
| booster earnings | same package name | same |
| admin booster earnings (`/admin/finance/booster-earnings`) | same package name | same |
| admin order record, Service row | "Mythic to Honor · 25-star climb · account play" | "Custom rank boost" |

Nothing scrolls sideways on any of them.

### M6: PASS

At all four widths, the alerts show the name first with the 8-character reference after it: "Nadia Petrova 5eed819a", "Tom Becker 5eedb77d". Rows without a name keep the reference alone. Nothing scrolls sideways, including at 390 (`m6-alerts-390.png`, `m6-alerts-1440.png`).

## Part 2: regressions and anything new

Checked surfaces:

- **admin navigation:** shell, sidebar, menu sheet, lists, records, and the sign-in/sign-out boundary (as M1);
- **review records** (as M3);
- **quoted orders**, customer and admin (as M4);
- **seller submission records**, both sides;
- **the discount strip:** the account listing and shop product (CLS 0, and the strip reads correctly);
- **booster Today, the assignment, earnings and admin alerts** (as M5 and M6).

No regression from these fixes.

### N1 (P3): the review record's header is out of order and repeats the way back

- **Repro:** admin `/admin/reviews/730280b5…` and customer `/reviews/730280b5…`, any width (`m3-review-5302-1440.png`, `m3-review-5302-390.png`, `m3-review-5301-390.png`).
- **The header reads, top to bottom:**
  - breadcrumb (desktop), or "← Reviews" (admin at 390);
  - a large outline "Refresh review" button;
  - "← Back to review list";
  - the "Admin workspace" or "My account" eyebrow;
  - the h1.
- **The problems:**
  - The refresh action sits above the way back and the title.
  - At 390 the admin page has two back links, one after the other.
- **Compare:** on the other records (order, submission), Refresh is quiet and sits in the meta row under the title, and there's one way back.
- **Fix:** give the review record the same header as the other `RecordShell` records:
  - one back link;
  - eyebrow, then the h1;
  - the meta line with the refresh as a quiet action in it;
  - no separate route-header action row above.
- **Status:** I can't tell from build 17 whether this predates L3/L4 or came with them. It is cosmetic and doesn't block.

### Notes (not FAILs)

- **Alerts card at 390:** "Last sent 8 Nov, 19:33" breaks across lines ("Last sent 8" / "Nov, 19:33"). A no-break space inside the date would keep it whole, the way `joinSeparators` keeps the "·".
- **Record h1 sizes still vary between record types:** round 13's note, unchanged.

## Verdict

M1–M6 pass at the required viewports, with keyboard and both reduced-motion settings. Money comes from real data, is champagne where it heads a record, and never moves. My round-13 R1 is closed. The one new finding (N1, P3) and the notes don't block.

**AGREE**
