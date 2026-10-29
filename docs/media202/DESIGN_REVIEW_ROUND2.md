# MEDIA202 — senior UI/UX design review, round 2

Reviewer: independent senior UI/UX designer (author of `UX_DESIGN.md` and `DESIGN_REVIEW_ROUND1.md`). Date: 29 October 2026.
Gate: `docs/redesign/DESIGN_CHANGE_GATE.md`.

## Verdict: **FAIL — findings**

- Round-1 findings: 14 of 16 are resolved and 2 are accepted as partials.
- Blocked evidence: B1–B5 are now supplied. The viewer, sell dialog, admin-in-context, public and news states are all reviewable, so nothing remains BLOCKED.
- New findings: two narrow-width text-wrapping defects (high), two viewer presentation defects (medium), one dialog-state defect (medium) and four low items, listed below. None needs a redesign; all are local CSS or state fixes.

## Evidence reviewed

- `.cache/media202/frontend6/captures/`: 271 PNGs. I inspected:
  - all `r1-*` re-captures
  - viewer picture, zoom, video, failure, focus, strip-overflow and closed-focus-return states at 320, 390 and 1280
  - the sell-dialog states: uploading, interrupted, waiting, stopped, throttled, rejected, ready, reopened, needs-information, review-blocked, close prompts, session-changed, games, submitted, details-draft, and 200% text at 1280
  - admin submission seller media and the listing media editor in the real record shells (1280 and 390), plus readiness-blocked
  - `cards-video-chip-light-390` and the news editor refused-save state
- Limits:
  - Chromium only; WebKit is not installed on the server. This is still recorded as a limit.
  - The 200% check is root font-size emulation (WCAG 1.4.4), not page zoom.
  - The pre-existing immersive-cards and wanted-accounts 320 failures were ignored as instructed.

## Round-1 findings — verification

| ID | Status | Evidence / note |
|---|---|---|
| R1-01 | **Resolved** | `r1-01-*`: glyph and file name while uploading, paused and stopped; warning glyph and name when rejected; news block too. |
| R1-02 | **Resolved; regression in R2-02** | Header measured at 93 px; Close sits top-right at 1280 (`r1-02-sell-dialog-close-1280`) and at 320. Footer is one row, but see R2-02. |
| R1-03 | **Accepted partial** | Real thumbnails for pictures; 2 × 2 strip at 320. After a reload a ready video shows the glyph, which is the agreed fallback because there are no server posters. |
| R1-04 | **Accepted partial** | Listing video is 16:9, max 36 rem, below the 2 × 2 picture grid. The news empty slot is bounded. Placing it below the grid instead of inside it is acceptable. |
| R1-05 | **Resolved** | `r1-05`, `admin-submission-seller-media-1280`: read-only previews use contain. |
| R1-06 | **Resolved** | `r1-06-*`: current files first; closed “Replaced files (n)” with compact rows and the “Replaced” tag; originals count shows current items only; checking replaced files show “Not ready”. |
| R1-07 | **Resolved** | `r1-07`: each error appears once, under the title. |
| R1-08 | **Resolved** | `r1-08`: file details line inside the card; no Ready chips in read-only panels. |
| R1-09 | **Resolved** | Disclosure markers on “Selling help” and “Seller originals”. |
| R1-10 | **Resolved** | Warning inside the card with the agreed short copy (listing and news). |
| R1-11 | **Resolved** | Two action rows; 2 × 2 grid at 1280; correct at 320. |
| R1-12 | **Resolved** | “Paused · 42% · 4 of 9.5 MB”. |
| R1-13 | **Resolved** | The seller draft summary no longer shows the authority line. |
| R1-14 | **Resolved** | Field-group gap and footer alignment corrected. |
| R1-15 | **Resolved** | Drafts reopen on Photos & video or Review as appropriate. |
| R1-16 | **Resolved** | The removal-uncertain preview is dimmed. |

The news refused-save deviation is verified. The block shows “Wait for the video to finish, then save.” and the upload keeps progressing (79%).

## New findings

### R2-01 (H) — Viewer “Close ×” wraps letter by letter at 320 px
- **Where:** `viewer-picture-320`, `viewer-focus-previous-320`, `viewer-strip-overflow-320` and every picture viewer state at 320. The button renders as “Cl / os / e ×”.
- **Impact:** a broken-looking primary control on the most-used mobile width.
- **Required outcome:**
  - The top-bar controls never wrap their labels (`white-space: nowrap`).
  - Below 360 px, Close may become a 44 × 44 “×” icon button with the accessible name “Close viewer”, or the zoom group may tighten.
  - The counter, zoom group and Close must fit on one row at 320 without wrapping any label.

### R2-02 (H) — Sell dialog “Back” wraps to “Bac / k” at 320 px
- **Where:** `r1-02-sell-dialog-compact-320`, `sell-dialog-reopened-320`, `sell-dialog-needs-information-320`, `sell-close-uploading-320`.
- **Repro:** one-row footer on step 2.
- **Impact:** a broken button label. It also leaves an unused gap at the right, because the buttons don’t fill the row. Step 3 (“Submit for review”) is fine.
- **Required outcome:**
  - Back: `flex: 0 0 auto`, `white-space: nowrap`, about 6 rem minimum.
  - Primary: `flex: 1`. The two buttons fill the row with no label breaking inside a word.
  - “Submit for review” may wrap to two lines only if it cannot fit at 320.

### R2-03 (M) — Viewer video is not scaled to the stage
- **Where:** `viewer-video-1280`: the video renders about 320 × 180 in the middle of a roughly 1,280 × 640 stage. `viewer-video-320` behaves the same way.
- **Impact:** pictures fill the stage but the video stays at its intrinsic size. That defeats the purpose of the full-screen viewer and makes the native controls tiny.
- **Required outcome:** the video fills the stage like pictures (`width/height: 100%`, `object-fit: contain`, letterboxed on the viewer background), at every width.

### R2-04 (M) — Broken-image icon in the viewer thumbnail strip
- **Where:** `viewer-video-failure-1280`. The second thumbnail shows the browser’s broken-image glyph.
- **Required outcome:** a failed thumbnail shows the same neutral picture glyph on the dark tile used elsewhere, keeping its accessible label (“Picture 2”).

### R2-05 (M) — Footer stays visible during the close confirmation
- **Where:** `sell-close-uploading-320` (and the unsaved and uncertain prompts). “Upload in progress” replaces the body, but Back and Continue remain in the footer.
- **Impact:** two competing sets of actions. Back and Continue make no sense while the user is deciding whether to close.
- **Required outcome:** while a close confirmation is shown, hide the step footer (or make it inert and visually hidden). The prompt’s own buttons are the only actions.

### R2-06 (L) — “Requested changes” collapsed note is unreadable at 320 px
- **Where:** `sell-dialog-needs-information-320`: “Requested changes P.. Show”.
- **Required outcome:** in the collapsed form, put the heading on its own line, followed by the note clamped to two lines, then “Show”.

### R2-07 (L) — Session-changed recovery actions run together at 320 px
- **Where:** `sell-session-changed-320`. “Sign in to this workspace”, the “Check submission access” button and “Return to submissions” flow inline, so the last link wraps around the button.
- **Note:** this is the reused existing panel, but it now sits on the sell flow.
- **Required outcome:** stack the three actions vertically with the standard action gap. Sign in comes first, as a primary link styled as a button.

### R2-08 (L) — Initial dialog focus lands on Close
- **Where:** `r1-14-step1-spacing-footer-1280`, `sell-zoom200-step1-1280`, `r1-15-*-320`. On open, the native dialog focuses the first control, Close, and shows its focus ring.
- **Required outcome:** on open, focus the current step heading (`tabIndex=-1`), consistent with step changes (§2.2). Screen readers then announce the step, and keyboard users start in the content.

### R2-09 (L) — Empty slots in the seller’s read-only details are full-size
- **Where:** `r1-13-draft-summary-no-authority-1280`. “All seasons match & win rate · Not provided” is a 4:3 empty preview.
- **Required outcome:** reuse the compact dashed “Not provided” card from the admin panels for empty read-only slots.

## Round-3 evidence needed

- R2-01: viewer top bar at 320 and 390, for picture and video items.
- R2-02: footer at 320 on steps 1, 2 and 3 (and with 200% text at 1280).
- R2-03: viewer video at 320, 768 and 1280 with a 16:9 and a portrait test video.
- R2-04: viewer with a failed thumbnail.
- R2-05: each close prompt at 320 and 1280.
- R2-06 through R2-09: one capture each at the width where the finding was raised.
- No other re-captures are needed. Previously verified states only need re-checking if the fixes touch shared CSS (`slot.css`, `viewer.css`, `sell.css`).
