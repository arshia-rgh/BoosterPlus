# MEDIA202 — senior UI/UX design review, round 1

Reviewer: independent senior UI/UX designer (author of `UX_DESIGN.md`). Date: 29 October 2026.
Gate: `docs/redesign/DESIGN_CHANGE_GATE.md`.

## Verdict: **FAIL — findings** (with one **BLOCKED** evidence area: the media viewer)

The overall direction is right. Slot cards, labels, the stepper, the review step, the seller-media panel, the listing media editor, the card “Video” chip, the detail gallery and the news video block all follow the decisions. The findings below are layout, state-clarity and consistency problems that must be fixed before PASS. The viewer cannot be judged from the round-1 captures; see B1.

## Evidence reviewed

- `.cache/media202/frontend3/captures/`: 124 PNGs. Chromium desktop at 320, 768 and 1280; Pixel 7 touch at 390.
- `.cache/media202/frontend3/sell-captures/`: intake, review, profile-required, published, and the seller/admin next-step pages.
- Source read to confirm behaviour where captures are ambiguous: `frontend/app/media/{slot,viewer}.tsx/.css` and `frontend/tests/e2e/media202-review.spec.ts`.
- Implementer reconciliations and deviations in `docs/account-news-media-2026-10-29.md` and the round-1 hand-off.

### Limits

- **No WebKit.** WebKit is not installed on the qualification server, so there is no WebKit evidence. This is recorded as a limit, not a pass.
- **Viewer captures are unusable.** They were taken with `fullPage: true` (`shot()` in the spec). The fixed, top-layer dialog is rendered offset in a page-height capture: the top bar is cut off and the backdrop covers only part of the image. I cannot tell a capture artifact from a real covering/positioning defect. See B1.

## Findings

Severity: **H** = blocks the user or misleads about state; **M** = clear usability or consistency defect; **L** = polish.

### R1-01 (H) — Video slots show an empty black box when no frame is available
- **Where:** `slots-*` (Uploading video, Paused, Waiting for connection, Not accepted · Too long, Upload stopped), `news-editor-*` block 3, `listing-uploading-*`.
- **Repro:** a video slot in any non-empty state whose file has no decodable first frame (the synthetic fixture, or MOV/HEVC in Chromium).
- **Impact:** the preview area is a large blank black rectangle with no glyph and no file name. It reads as broken. A user cannot tell which file is uploading, and a rejected video has no warning glyph, unlike rejected pictures.
- **Required outcome:** whenever no frame is shown, render the video glyph centred, with the file name below it (one line, ellipsis). Rejected video also shows the warning glyph, as rejected pictures do. The reopened-draft card already does this; apply the same fallback to every state.

### R1-02 (H) — Sell dialog leaves too little working area at 320 px
- **Where:** `profile-required-320.png`; `review.png` at 320.
- **Repro:** open the dialog at 320 × 800.
- **Impact:** the sticky header (two-line title, Close on its own line, stepper) and the sticky footer (stacked Back/Continue with “Draft saved” beside them) take about 340 of 800 px. Less than 60% of the screen is left for the form. At 200% text zoom this would be unusable.
- **Required outcome:** at ≤ 600 px:
  - Header: title on the left, “Close ×” on the same row at top-right (44 px target). The title may wrap but must not push Close to its own row.
  - Footer: one row, with Back and Continue/Submit side by side filling the width (Back flexible, primary wider). “Draft saved” becomes a small line above the buttons or inside the header.
  - Target: header + footer ≤ 200 px at 320 × 800.
  - Also fix at 1280: “Close ×” should sit at the header’s top-right, not beside the title (`justify-content: space-between` on the title row).

### R1-03 (M) — Review-step media strip
- **Where:** `review.png` at 1280 and 320.
- **Impact:**
  - At 1280, a “Ready ✓” Profile shows a generic picture glyph instead of the seller’s actual picture, so the seller cannot confirm what they are submitting.
  - At 320, the strip becomes four full-width tiles of about 190 px each, so the checkbox and Submit sit far below the summary.
- **Required outcome:**
  - Ready items show the real thumbnail: the local blob in the same session, otherwise the seller’s own preview grant. Fall back to the glyph only when neither exists.
  - Below 34 rem the strip is a 2 × 2 grid of compact thumbnails (about 64–96 px) with label and state.

### R1-04 (M) — Video slot is unbounded in wide containers
- **Where:**
  - `listing-full/blocked-1280`: Video card about 720 × 540.
  - `listing-codec-1280`: about 1,150 px wide.
  - `news-editor-1280`: about 1,080 × 500 dashed area.
- **Impact:** a single empty or ready slot dominates the page and pushes everything else far down. It is out of proportion with the picture cards.
- **Required outcome:**
  - Slot preview: 16:9 for video, with `max-width: 36rem` (listing) and the article measure (news).
  - The empty state can be shorter: `max-height` about 14 rem in the news editor.
  - In the listing editor, the Video card sits in the same grid as the pictures, spanning at most two picture columns.

### R1-05 (M) — Admin read-only previews crop seller screenshots
- **Where:** `seller-media-*`, Seller originals in `listing-*`.
- **Repro:** a 1080 × 2400 portrait seller screenshot.
- **Impact:** `object-fit: cover` in a 4:3 frame hides about 60% of a portrait screenshot. Staff review exactly these files for private details and quality, so the inline preview must show the whole image.
- **Required outcome:** read-only seller previews (submission Seller media, Seller originals) use `object-fit: contain` on the dark frame. Editable listing slots keep `cover`, because they preview the crop.

### R1-06 (M) — Replaced seller files are inconsistent and compete with current files
- **Where:** `seller-media-1280-1` (“Replaced files” group with a “Replaced” tag), and `listing-*` Seller originals (“Profile · replaced”, “Any other · replaced” interleaved with current files, one in “Checking file”).
- **Impact:**
  - The two admin views of the same data use different names and placement.
  - Replaced files are the same size and placed among current originals.
  - The disclosure count “Seller originals (5)” counts replaced files.
  - Staff can mistake a superseded file for the seller’s current one.
- **Deviation judgement:** keeping superseded files visible is accepted, but only in a subordinate form.
- **Required outcome:** one shared component in both places:
  - Current items first.
  - Then a closed disclosure **“Replaced files (n)”** with compact rows (64 px thumbnail, slot label, “Replaced” tag, View, Download).
  - The originals count shows current provided items only.
  - A replaced file still “Checking” shows only “Not ready”, with no preview.

### R1-07 (M) — Client-validation errors are shown twice
- **Where:** `slots-1280` “Needs attention”: All seasons, Any other and Video show the error under the title and again in the status line.
- **Required outcome:** show each error once, under the title, linked by `aria-describedby`. The status line is for upload state only. Profile “Add a profile picture.” already behaves correctly.

### R1-08 (L) — Read-only originals: meta outside the card, “Ready” chips
- **Where:** Seller originals in `listing-*`. The “PNG · 1.2 MB · 1080 × 2400” line renders below the card border. Every original carries “Ready ✓”.
- **Required outcome:** the meta line goes inside the card, as in the submission Seller media panel. Drop the “Ready” chip in read-only seller panels, since every listed file is ready by definition.

### R1-09 (L) — Disclosures lack the disclosure marker
- **Where:** “Selling help” (step 1, `intake.png`) and “Seller originals (n)” (`listing-full-320`, `listing-originals-open-390`).
- **Impact:** they look like plain bold text or a static box. Other disclosures on the site (Price breakdown, Availability notifications, Collector) show ▸.
- **Required outcome:** use the existing `<details>`/summary styling with the marker.

### R1-10 (L) — H.264 warning placement and copy
- **Where:** `listing-codec-*`. The warning sits under the whole card as a separate banner.
- **Required outcome:** place it inside the Video card, under the slot title, in the warning tone. Shorten it to: **“Not H.264 — some browsers can’t play it. Upload an H.264 MP4.”** Use the same text in the news block.

### R1-11 (L) — Picture card actions and grid
- **Where:**
  - At 320 (`listing-full-320`): “Replace, Remove, Move up” wrap onto one row and “Move down” drops to the next.
  - At 1280: three picture columns leave Picture 4 alone on a second row.
- **Required outcome:**
  - Actions form two fixed rows: file actions (Replace, Remove), then order actions (Move up, Move down).
  - The pictures grid uses 2 columns, so 4 slots form a 2 × 2 grid.
- **Deviation judgement:** custom Move buttons instead of `Ordering` are accepted. They must keep focus on the moved card, as in `listing-reordered`; verify this in round 2.

### R1-12 (L) — Progress text separator
- **Where:** `slots-*`. “Paused · 42% 4 of 9.5 MB” and “Uploading 42% 5.3 of 12.5 MB”.
- **Required outcome:** “Paused · 42% · 4 of 9.5 MB” and “Uploading 42% · 5.3 of 12.5 MB”.

### R1-13 (L) — Seller draft summary shows staff-style copy
- **Where:** `/sell/:id` details under the dialog (`intake.png`, `review.png` background): “Authority has not been declared.”
- **Impact:** a seller still filling a draft is told they lack authority before they have reached the confirmation step.
- **Required outcome:** in the seller’s draft summary, omit the authority line. Show it only to staff, or once the submission has been submitted.

### R1-14 (L) — Step 1 spacing and footer alignment
- **Where:** `intake.png` at 1280.
- **Impact:**
  - The help text “Only you and our team see this.” touches the “Notes” label (no gap between field groups).
  - Footer buttons are inset about 16 px from the body’s left edge.
  - “Draft saved” sits above the button baseline.
- **Required outcome:** apply the standard field-group gap (as in `.form-grid`). Align the footer content to the body’s left edge, with the status vertically centred to the buttons.

### R1-15 (L) — Reopen step for drafts
- **Deviation:** inside `/sell/:id` the dialog always opens on Account.
- **Judgement:** partially accepted. For `needs_information`, opening on Account (where the Requested changes note is) is correct. For a draft whose step 1 is complete, open on the first incomplete step (Photos & video when Profile is missing or an upload is unfinished, otherwise Review), as decided in §2.6.

### R1-16 (L) — Removal-uncertain preview not dimmed
- **Where:** `slots-*`. The preview stays at full strength while saying “Removal not confirmed.”
- **Required outcome:** dim it (opacity about 0.5), as in the Removing state, so it does not read as a kept file.

## Implementer deviations — decisions

| Deviation | Decision |
|---|---|
| Remove hidden on Profile during needs_information | **Accepted.** Replace must remain available; verify in round 2. |
| Seller media hidden while the submission is a draft | **Accepted.** No empty heading may remain. |
| Superseded files under “Replaced files” | **Accepted with changes** (R1-06). |
| Custom Move up / Move down instead of `Ordering` | **Accepted** (R1-11 layout). |
| Only the next empty picture slot shown | **Accepted.** Matches §4.2. |
| News drafts cannot be saved mid-upload | **Accepted.** Staff stay on the page under the draft guard. The block issue must read **“Wait for the video to finish, then save.”** while uploading. The upload must continue after a refused save; show this in round 2. |
| Lowercase “video” block option | **Accepted.** Consistent with the other options. |
| Dialog opens on Account inside `/sell/:id` | **Partially accepted** (R1-15). |
| New copy | Accepted: “Uploads stay private until the listing is published.”, “Too many uploads. Continuing shortly · 42%”, “Couldn’t save this file.”, “Preparing video… 30%”, “This file changed or can’t be read. Choose it again.”, “Earlier picture n” / “· Card picture”, “Replaced” / “Replaced files”, review strip “Not added” / “Uploading” / “Upload stopped”, and “Creation was not confirmed”. Changed: the H.264 text (R1-10), and “Profile · replaced” is replaced by the shared “Replaced” tag (R1-06). |

## BLOCKED — missing evidence required for round 2

### B1 — Viewer
Recapture every viewer state with `fullPage: false` (viewport only), at 320 × 640, 390 × 844 (touch), 768 × 1024 and 1280 × 800:
- picture fit
- zoom 2× panned
- zoom 4×
- first item (Previous disabled)
- last item video playing
- video failure
- picture failure
- reduced motion
- thumbnail-strip overflow at 320
- keyboard focus visible on Close, Previous, Next, a thumbnail, and the zoom buttons
- `seller-media-viewer` (admin)

Also include one capture of the page after closing, with focus back on the opener.

### B2 — Sell dialog
Captures at 320 and 1280 unless noted:
- `/sell/new` tile grid; `?slug=` auto-open.
- Step 1 with the validation error summary and focus; needs_information callout.
- Step 2 with each slot state inside the dialog: uploading picture, uploading video, paused, waiting for connection, checking, check delayed, ready picture/video, rejected, upload stopped, replacing, removal uncertain, too many uploads.
- Close prompts: unsaved changes, upload in progress, creation not confirmed.
- Reopened draft with a stopped video, before and after re-choosing the same file.
- Session-changed recovery panel.
- Review step with blocking problems (summary and focus).
- Submit success landing on overview with “Submitted for review.” focused.
- `/sell/:id` details: draft, with the Continue button, and submitted (read-only media).
- 200% text zoom at 1280 on steps 1 and 2.
- Profile in needs_information (Remove hidden, Replace present).

### B3 — Admin in context
- Seller media inside the real `/admin/submissions/:id` record shell at 390 and 1280.
- Listing media inside the real inventory editor record shell, including the publication readiness blocker and the card preview built from the Thumbnail (`listing-preview`), for both a seller and a PLAYORA-owned listing.

### B4 — Public, small
- Detail main figure keyboard focus ring and hover (zoom-in cursor).
- Card “Video” chip at 390 over a light image.

### B5 — News
- Editor block while uploading after a refused save (the deviation above).
- Public article video at 320 with and without a playable file.

Round 2 must also re-show every R1 finding’s screen after the fix, at the viewport where it was found.
