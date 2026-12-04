# threejs · review round 29 · build 32 defect fixes

27 November 2026. Reviewer: threejs (Claude session). Read-only. Layout runs only: Chromium with the GPU disabled, on `threejs.localhost`.

**Manifests verified:**
- storefront and moments: `manifest-333072de` / `root-Bf1fyo_a`;
- admin: `manifest-8a327bed` / `root-F4j2xstW`;
- booster: `manifest-7721e37e` / `root-C7oQplLL`.

**Evidence:** `threejs/screenshots/r29/` (`p29.mjs`, `p29b.mjs`). "200% text" means the root font size set to 200%, as the repository's `layout.spec.ts` does. For D7 I altered API responses in my own browser only; the servers were untouched.

## Part 1 · The fixes

| ID | Verdict | Measured |
| --- | --- | --- |
| D1 | **PASS** | No sideways scroll at any width, at 100% or 200%. At 100% the home h1 has no mid-word break at 320, 390, 768, 1024 or 1440. At 320/200% it breaks "diamonds" and "accounts" mid-word, which the D1 ruling accepts. At 390/200% there's no mid-word break. |
| D1b | **PASS** | Home and hub rows at 100%: Boosting text sits under its emblem pair at 320 and 390 (the existing phone emblem-line rule), and every other row has its text beside the picture at every width. I compared row structure, not pixels, against build 31. At 320 and 390 with 200% text, all rows stack the text under the picture, with no scroll and no mid-word break. |
| D2 | **FAIL (P3)** | I ran axe (heading-order, document-title, landmark-unique, page-has-heading-one, empty-heading) on 329 pages: storefront and customer at 1440 and 390, admin and booster at 1440. It found 92 `section-heading` / `subsection-heading` elements. **One heading-order hit remains inside D2's listed scope:** `/admin/news/5eed8606-0250-4107-8d55-553526827108` at 1440, on a bare `h3` (`news/editor.tsx` is in the D2 file list). **Fix:** find that h3 in the editor, which isn't one of the four converted sections, and give it the D2 treatment. **Acceptance:** heading-order clean on that page. |
| D4 | Not exercised | The review fixture has no touch Back flow for it. Source: `ui/record-drafts.tsx` now reports through `useLayoutEffect`, as described. I'm relying on B's suite. |
| D5 | Not exercised | The review fixture has no terms-review top-up. Source: `wallet/page.tsx` clears the hand-off state whenever it names this top-up (`handedOff`). I'm relying on B's unit test. |
| D6 | **PASS** | At 390, "Grant spending credit" is hidden and the "Editing needs a larger screen" note is visible, in the same card style as the other locked finance decisions (`D6-390-note.jpeg`). At 768 and 1440 the button is visible and the note hidden. |
| D7 | **PASS** | `/admin/shop` and `/admin/accounts` at 1280 and 1440, with a 150-character primary cell: no page scroll, the table fits its column (909–1069 px), the primary cell wraps, and the header stays sticky (`position: sticky`; it pins at 64 px on accounts at 1280 after scrolling). |
| D8 | **PASS** | At 320×800/200% the dialog is the only scroll surface for the content, the header scrolls away, and the sticky pay footer (260 px) leaves 540 px for the body. At 390/100% the footer is 69 px. At 1024×600 nothing is sticky and the whole dialog scrolls, as in build 31. |
| D9 | **PASS** | "Save and add photos" starts at the fields' left edge at 320, 390 and 1280 (16/16 and 304/304). The fieldset has no border or padding. |
| D10 | **PASS** | At 1280 I disabled the ladder's fieldset in the page. All 10 stops became `aria-disabled`, `tabindex -1` and opacity 0.45. A click on Mythic and Space/Enter left the climb unchanged, with 0 estimate requests. **Control:** the same click without the lock does change it ("From Mythic"). Unpaused, there are 0 disabled stops and opacity is 1 after load. |
| D11 | Not exercised | The review fixture has no paused service, and its pause flag comes from the server-side loader. Source: `dynamic-form.tsx` gives Continue `aria-disabled` and `aria-describedby` pointing at the focusable note. |
| D12 | **PASS** | `/games/mobile-legends/services/missing` returns 404 with the title "Option unavailable — PLAYORA" and noindex. axe document-title is clean. |
| D13 | **PASS** | axe landmark-unique is clean on `/account`. |
| D14 | **PASS** | `/games` rows have their text beside the thumbnail at 100% at every width. At 320 and 390 with 200% text, the text goes under the thumbnail, with no scroll and no mid-word break. |

**Remaining axe hits outside D2's file list** (probably pre-existing; I didn't verify against build 31; follow-ups, not counted):
- heading-order:
  - `/account/wallet`: `.wallet-credit-summary > h3`;
  - `/reviews/730280b5…`: an `h3`;
  - `/admin/reviews/730280b5…`: the PLAYORA response `h3`.
- landmark-unique:
  - `/sell/14038786…`: `.seller-discount-card` (pending);
  - `/admin/finance/wallet-activity`: a nested wallet-entry section.

## Part 2 · Regression smoke (partial)

- **Cold-load layout shift** on the changed routes (3 loads each at 390 and 1440):
  - 0 on `/account`, `/sell/new`, `/account/wallet`, and on every route at 390.
  - The only non-zero values are the known header/wallet-chip shift (0.0003–0.0007) and the hub's "10+ items" line (0.0031 at 1440).
- **Not run this round** (usage limit): the full sweep, the class/jade scan, the AF2 plate rerun and the moment checks. No GPU work was needed.

## Verdict

**OBJECT: D2 (P3).** One heading-order violation remains in the news editor (`/admin/news/:id`), which is inside D2's own scope. Every other fix I could exercise passes. D4, D5 and D11 weren't exercised by the review fixture, and the regression sweep and colour scan weren't run.
