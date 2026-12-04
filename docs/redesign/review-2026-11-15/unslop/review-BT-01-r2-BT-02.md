# BT-01 round 2 and BT-02 re-check: unslop

**How this was checked.**
- **Build.** The current build on `unslop.localhost` 5301–5303, signed in through the review shortcuts (maya, owner, booster) and through the real `/admin/login` with `admin@playora.test` and `000000` for the staff authenticator step.
- **Tooling.** Playwright Chromium, viewer zone Asia/Tehran, at 1440×900 DPR 2, 1024×768, 768×1024 and 390×844, plus a reduced-motion context.
- **Evidence.** `screenshots/bt02/`:
  - `bt02-{d,l,t,m}.json` (probe output per viewport) and per-state PNGs;
  - `bt01-regress/` (the BT-01 probe re-run at 1440 and 390).

## 1. BT-01 round 2

| Item | Result | Evidence |
|---|---|---|
| R-004 status word alignment | **PASS** | Every status word in a row-leading position starts 22 px from the pill on `/support` and `/orders` at all four widths, and the mark box is 14 px for both dot and icon (`r2-align-support-*.png`). One case is not a defect: ended statuses ("Cancelled", "Expired") have no mark by spec, so their word starts at 0. They appear only inline after the order title on `/orders`, where no column forms. |
| R-005 booster wallet link | **PASS** | "View earnings and agreements" now computes jade (`rgb(91, 227, 160)`). The link probe on `/booster/wallet`, `/booster/earnings` and `/account/wallet` finds no unclassed link that is neither jade nor underlined. |
| No regression on the items I passed in round 1 | **PASS** | The BT-01 probe re-run at 1440 and 390 shows all of these unchanged: gutters 64 / 16, workspace and admin h1 32 / 600, header rows 64 px with the bottom line, no jade rim, no date outside the formatter, no jade status. The only remaining "body-coloured links" are the finance view tabs and the home story chapter nav, which are tabs (`bt01-regress/bt01-{d,m}.json`). |
| Lint suppression | **PASS** | The one new suppression is next-line scoped with an inline reason: `// eslint-disable-next-line security/detect-object-injection -- key is a catalog field key from the service's own rules.` on `unitsValue` in `app/catalog/rank-goal-fields.tsx`. The other suppressions in the diff are existing ones moved with their code (`StatusMark`, `StatusBadge`), each with a reason. |

## 2. BT-02

| Item | Result | Evidence and notes |
|---|---|---|
| R-007 workspace loading shell | **PASS** | Under `slow&ms=3000` I checked 8 routes (`/account`, `/orders`, `/account/wallet`, `/support`, `/orders/…0004/progress`, `/booster`, `/booster/orders`, `/booster/wallet`) at 1440, 1024 and 768. CLS was 0.0017–0.0053, all from `header-actions`. "Sign in" was never visible in 14 samples per route, the h1 stayed at one position, and the navigation was present from the first sample. **The known residual did not reproduce:** `/account` at 768 measured 0.0053, against B's 0.0056. Under reduced motion the loading state runs no animations (`getAnimations()` empty). |
| R-008 wallet chip | **PASS** | The chip reads "USD 65.61" with a champagne dot at every width, and its accessible name is "Wallet, cash USD 65.61, spending credit USD 10.00". The popover shows Cash 65.61, Credit 10.00 ("Can’t be withdrawn"), Held 30.00 and the actions (`chip-popover-m.png`). |
| R-009 focus ring and authenticator step | **PASS** (checked live) | On the real `/admin/login` at 1440 and 390, after email plus `000000`: focus is in "Authenticator or recovery code" (`autocomplete="one-time-code"`, `inputmode="numeric"`). "Verify" is the only jade control, sign-out is the text link "Not you? Sign out", the Google note is gone and the h1 shows no ring (`admin-mfa-step-d.png`). |
| R-010 sign-in pages | **PASS** | On all three portals at four widths: no art; one 400 px card (326 px at 390) with radius 16, top at 157–198 px. Order: h1, (staff label), email, terms, "Send verification code", "Lost access to your email?" (`signin-*.png`). |
| R-011 single error | **PASS** | One inline message ("Enter your email address." / "Enter your work email.") and no summary; focus goes to the email field. The primary does not move inside the card at any width. On `/admin/login` at 390 the page scrolls 5 px to bring the focused field into view; the button's position relative to the card is unchanged (448 → 448 at 1440, 443 → 443 at 390). |
| R-012 authenticator setup dialog | **FAIL** | See fix 1. |
| R-013 refresh controls | **FAIL** | Staff side passes: `/admin/orders` and `/admin/support` have a 16 px icon button named and titled "Refresh" with "Updated just now" (`aria-label` "Updated 16 Nov, 01:08"). Customer side fails: see fix 2. |
| R-015 duplicate titles | **PASS** | `/account/wallet` has the h1 "Wallet" only; `/booster/wallet` has "Your earnings wallet" then "Download your data"; `/admin` has "Overview" only. |
| R-016 activity rows | **PASS** | Notification rows are one link each with no underline, an unread dot, the time on the right and no per-row button; there is one "Mark all read" (`notifications-d.png`). |
| R-017 empty and error states | **FAIL** (copy) | `/orders` empty: no search or filters, the centred block, "No orders yet · … · Browse Mobile Legends". `/orders` and `/account/wallet` errors: one line and a secondary "Try again"; "Top up" is secondary. The account overview error fails: see fix 3. |
| R-026 hash links | **PASS** | Two hash changes on `/account` and `/` produced zero API requests at every width. |
| R-030 failed pictures | **PASS** | On `/games/mobile-legends/news` (the fixture serves no article art): no `<img>` without `src`, no visible broken-image glyph, and lazy loading on. "Artwork unavailable" still prints there; that is R-073 (BT-07), not R-030. |

## 3. Required fixes

### 1. R-012: "Enable authenticator" is not the primary

- **Repro.** Signed in as maya, `/account/security` → "Set up authenticator", at 1440 and 390. The button computes `class="ui-button button"`, `background-color: rgba(0,0,0,0)`, `border: 1px solid rgb(107,139,121)`: an outlined secondary.
- **Problem.** The jade text "Can’t scan? Show setup key" is the most prominent coloured element in the dialog, so the hierarchy is still inverted. The dimming to 45 % until six digits and the text-style "Cancel setup" are correct.
- **Screenshots.** `screenshots/bt02/mfa-dialog-1-d.png`, `mfa-dialog-2-d.png`, `mfa-dialog-2-m.png`.
- **Fix.** Render "Enable authenticator" with the primary variant: jade fill with `--jade-ink` text, full width, 48 px. Keep the 45 % "not ready" styling and Enter-to-submit. The register's spec says "Enable authenticator primary jade". The setup-key disclosure stays as is.

### 2. R-013: customer pages still have refresh buttons

- **Repro.** Signed in as maya, 1440. Each of these renders a visible button:
  - `/account/sessions`: "Refresh sessions";
  - `/favorites`: "Refresh saved items";
  - `/availability`: "Refresh alerts";
  - `/privacy`: "Refresh privacy requests";
  - `/reviews`: "Refresh reviews".
- **Problem.** The final spec says customer pages carry no refresh control. B's acceptance list covered six pages and these five were missed.
- **Fix.** Remove the five buttons and wire `useRefreshOnReturn` on each list. A failed read keeps its "Try again" in the error block.
- **Possible exception: sessions.** If staff consider the sessions list security-sensitive enough to need a manual re-read after "Sign out this session", that is better solved by re-reading after the action, which R-013 already requires ("after actions"), than by a standing button.

### 3. R-017: the account overview error says "Try again" twice

- **Repro.** Signed in as maya, scenario `error`, `/account`, any width. The block reads "Your orders and messages didn’t load", then "That didn't go through. Try again.", then a "Try again" button.
- **Screenshot.** `screenshots/bt02/account-error-d.png`.
- **Problem.** Three statements for one failure: the heading already says what failed, and the generic sentence repeats the button.
- **Fix.** In error blocks that have their own heading and a "Try again" button, drop the generic line. Keep "send support this reference: …" only when a real `X-Request-ID` exists. Elsewhere, if the generic line is kept, it reads "That didn't go through." without the trailing "Try again."

## 4. Notes, no FAIL

- **Wallet popover radius.** It is 12 px at 1440 and 0 at 390 (a sheet). If it counts as a floating panel under R-003, it should be 16 at ≥ 768. I raised this in round 1 and still do not count it against BT-02.
- **Booster wallet heading.** "Download your data" as the only h2 on `/booster/wallet` reads odd as the page's sole section heading. That is content, rebuilt in BT-09 (R-096).
- **Accessible names.** Buttons include hidden busy text in their text content ("Send verification codePlease wait…"). If that span is visually hidden but still in the accessibility tree while idle, screen readers announce "Please wait" on an idle button. Worth checking with the accessibility tree in BT-03; I did not confirm it.
