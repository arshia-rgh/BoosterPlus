# MEDIA202 — UX/UI design decisions

Independent senior UI/UX designer, 29 October 2026. Decision record before implementation; rendered review rounds follow (see §9). Scope: stepped “Sell your account” modal with photo/video slots, admin seller-media review, admin listing media editor, public account media lightbox and card indicator, news video block.

Numbers that engineering decides are written as parameters and must come from one shared frontend constant/API value, never retyped in copy:
`{PIC_MB}` picture limit (4), `{VID_MB}` video size limit, `{VID_MIN}` video duration limit, `{RESUME_H}` how long an unfinished chunked upload can be continued, `{NEWS_VID_MB}`/`{NEWS_VID_MIN}` if staff limits differ.

Visual direction is unchanged: green surfaces (`--surface #10241b`, `--raised #183126`, dialog `#10281f`, inputs `#0a2018`), primary green actions (`#90eabb`/`--accent #89efb0`), champagne `#e7c78a` only as an accent (required tag, current-item outline, video chip icon), danger `#ffb7b1`. No new fonts, no decorative animation, no on-page motion controls; OS `prefers-reduced-motion` only.

---

## 1. Shared components (reuse vs new)

| Component | Decision |
|---|---|
| `FormDialog` (`support/forms/dialog.tsx`) | **Reuse and extend**, do not fork. Add optional props: `className` (size variant), `confirm` copy override (title/body/stay/leave labels per guard reason), and a layout mode with sticky header + scrolling body + sticky footer. Keep its native `<dialog>.showModal()` focus trapping, Esc handling, focus return and `useFormGuard`. |
| `MediaSlot` (new, `media/slot.tsx` + `media/slot.css`) | One slot card used by: seller modal (4 slots), admin listing editor (thumbnail, 4 pictures, video), news video block. Presentational card driven by an upload state machine (pictures: existing single-PUT flow; video: engineering’s chunked/resumable flow). Auto-uploads on file selection — **no separate “Upload image” button** in these contexts. |
| `UploadImage` (`media/attachment.tsx`) | **Unchanged** for chat attachments and other existing uses. Do not retrofit. |
| `DownloadImage` | Replace in the new admin media panels by a one-click `MediaDownload` button (grant → immediate download). Leave existing chat usage unchanged. |
| `MediaViewer` (new, `media/viewer.tsx` + `viewer.css`) | The lightbox. Used by the public account gallery, admin seller-media panel and admin listing media editor (preview). Not added to news images in this release. |
| `AccountGallery` (`resale/gallery.tsx`) | Keep current look (main figure, numbered buttons, caption). Replace the “Enlarge screenshot” native dialog by `MediaViewer`; add the video item. |
| `CoverEditor` / `Images` picker (`resale/cover-editor.tsx`, `inventory.tsx`) | **Replaced** in the listing editor by `ListingMediaEditor` (§4). The conversation-attachment checkbox picker is removed. |
| `SubmissionEditor` / `SellerImages` (`submissions/form.tsx`, `images.tsx`) | **Replaced** by `SellAccountDialog` (§2). `SellerImages`’ “send screenshots as a message” step disappears: slot files bind to the submission automatically. |
| `Ordering` (`catalog/controls.tsx`) | Reuse for picture order (Move up / Move down / Remove), keyboard accessible, no drag-only ordering. |
| `LoadingImage`, `AccountImagePlaceholder`, `ServiceIcon` | Reuse for previews, loading and failure frames. |
| `RecordDraftBoundary` / `useRecordDraft` | Reuse for route-leave protection while uploads run. |

Engineering dependencies this design assumes (confirm in ENGINEERING_DESIGN.md; if any is not provided, the matching UX state below falls back as noted):
1. Seller slot files bind to the submission by slot key (`profile`, `history`, `other`, `video`), not via a chat message.
2. Video upload is chunked with byte progress and can continue after interruption for `{RESUME_H}` by re-selecting the same file.
3. A poster frame is produced for videos (fallback: dark frame with play icon).
4. Public listing/news videos play in all supported browsers (transcode or codec restriction). MOV/HEVC uploaded as-is will not play in many desktop browsers; UX fallback text exists but must not be the normal path.
5. Admin preview grants support HTTP Range for the whole viewing time (a one-minute grant would stop a long video mid-play).

---

## 2. “Sell your account” stepped modal

### 2.1 Entry and hosting
- **`/sell/new`** keeps the page but the game list becomes a grid of game tiles (game artwork via `asset`/`asset_alt` in a 16:9 `LoadingImage` frame + game name; whole tile is one button, min 44 px, focus ring on tile). Heading “Sell your account”, one line: “Choose your game.” Clicking a tile opens `SellAccountDialog` for that game.
- `/sell/new?slug={game}` (from game-page “Sell an account →” and “Sell your account” in Wanted accounts) opens the dialog automatically for that game. Invalid/paused slug: no dialog, tiles shown.
- **`/sell/:id`** (draft or `needs_information`): the “Account details” section shows a read-only summary with one primary button **“Continue selling”** (draft) / **“Edit and resubmit”** (needs information) that opens the same dialog in place. Opening a draft from the “Your account sales” list goes to `/sell/:id?section=details&edit=1`, which opens the dialog immediately.
- **Sign-in:** `/sell/*` already requires the customer portal; signed-out visitors go through sign-in and return to `/sell/new?slug=` → dialog opens. Nothing is collected before sign-in, so nothing is lost. If the session changes while the dialog is open, the dialog closes and the existing “Access changed. Private details and unsent drafts have been cleared.” recovery panel shows; the server draft and finished uploads remain.
- After the draft is created (end of step 1) the URL is replaced (no new history entry) with `/sell/new?slug={game}&draft={id}&step=media` so a reload reopens the dialog on the same draft and step. Closing the dialog after a draft exists navigates to `/sell/{id}?section=details` (the draft record); closing before a draft exists stays on the tile grid.

### 2.2 Dialog frame
- Title: **“Sell your {Game} account”**. Close button “Close ×” (existing).
- Width `min(48rem, 100vw − 1.5rem)`; **≤ 600 px viewport: full-screen sheet** (100 vw × 100 dvh, no radius, safe-area padding).
- Layout: sticky header (title, close, stepper), scrolling body, sticky footer (actions + save status). Long intake forms scroll inside the body; actions are always visible at 320 px.
- Stepper: ordered list of three steps — **1 Account · 2 Photos & video · 3 Review** — current step `aria-current="step"`, completed steps show a check and are buttons that jump back; steps after the current one are not clickable until reachable (step 2+ requires a created draft). At ≤ 400 px the stepper collapses to text “Step 2 of 3 · Photos & video” with a thin 3-segment bar.
- On every step change: body scrolls to top, focus moves to that step’s heading (`h3 tabIndex=-1`). All steps stay mounted (hidden) so running uploads continue while moving between steps.
- Footer save status (polite live region): “Saving…” / “Draft saved” / “Not saved · Retry”.

### 2.3 Step 1 — Account
- Fields: **Account title** (required; help “Only you and our team see this.”), the game’s existing dynamic intake questions (same `Input`, linked-choice and required rules as today), **Notes (optional)** (help “Anything a buyer should know. No login details.”, ≤ 2,000).
- Game-specific help (`intake.description`) stays as a closed disclosure “Selling help”.
- `needs_information`: a champagne-bordered callout at the top of step 1 titled **“Requested changes”** with the staff note (also repeated at the top of step 2 if the note exists, collapsed to one line + “Show”).
- Footer: **Continue** (primary). First Continue creates the draft (`POST /submissions` with the same request-key recovery as today) then saves answers; later Continues save only when changed. Validation uses existing `FieldValidation`: inline errors, error summary at the top of the body, focus to first invalid field. Uncertain creation keeps the existing recovery copy and button “Check the same submission request”.

### 2.4 Step 2 — Photos & video
- One line under the heading: **“Hide your login, email and recovery details.”** (privacy, keep). Second quiet line: “Pictures: JPEG, PNG or WebP, up to {PIC_MB} MB.”
- Four fixed slots in this order (owner labels):

| # | Slot title | Tag | Help (one line) | Accepts |
|---|---|---|---|---|
| 1 | **Profile** | `Required` (champagne tag) | Your in-game profile page. | picture |
| 2 | **All seasons match & win rate** | — | Season history with matches and win rate. | picture |
| 3 | **Any other** | — | Anything else worth showing. | picture |
| 4 | **Video of Elite and higher skins** | — | MP4 or MOV, up to {VID_MB} MB and {VID_MIN} min. | video |

- Grid: 2 × 2 when the body is ≥ 34 rem wide; one column below (row layout: 96 px square preview left, text and actions right) so 320 px stays compact.
- Legacy drafts whose screenshots were sent as messages: quiet line “Earlier screenshots stay in Messages.” Slots start empty; Profile is still required.
- Footer: **Back**, **Continue**. Continue is allowed while uploads are running (they keep going); it is blocked only when Profile is empty or rejected: slot error “Add a profile picture.” and focus moves to the Profile slot.

### 2.5 Step 3 — Review
- Compact summary: title, answered questions (same `dl` presentation as the existing read-only details), notes; a 4-item media strip (thumbnail + label + state). Each block has an **Edit** text button returning to its step.
- Permission checkbox, exact preserved text: **“I control this account and have authority to submit it for review”**.
- Footer: **Back**, **Submit for review** (needs_information: **Resubmit for review**). The button stays enabled; on click, blocking problems appear in the error summary and focus moves there:
  - “Add a profile picture.” (links to step 2 Profile)
  - “Wait for uploads to finish.” (any slot uploading/paused/checking)
  - “Remove or replace files that weren’t accepted.”
  - “Confirm you control this account.”
- Success: dialog closes, navigate to `/sell/{id}?section=overview` with a status message at the top “Submitted for review.” receiving focus. Messages, agreement, payout and activity stay in the existing `/sell/:id` workspace.

### 2.6 Closing, leaving and interruptions
- Close/Esc with nothing unsaved and no running upload: closes immediately (server draft persists).
- Unsaved step-1 edits: existing guard → “Discard unsaved changes?” / “Your saved draft stays.” / **Return to form** · **Discard changes**.
- Running upload (uploading/paused/checking a chunked video): confirm **“Upload in progress”** / “Closing stops it. You can continue later by choosing the same file.” / **Keep uploading** (primary) · **Stop and close**. Checking-only (bytes fully sent) closes without a prompt: checking continues on the server.
- Route navigation: `RecordDraftBoundary` with pending text “An upload is still running. Stay to let it finish, or stop it and continue later.” Tab close/reload: `beforeunload`.
- Background tab: uploads continue. Offline: video pauses automatically (“Waiting for connection”) and resumes when online. Phone lock/sleep: same as offline.
- Reopened draft with an unfinished video (within `{RESUME_H}`): slot shows “Upload stopped at 42%” + **Choose the same file** (continues from the confirmed offset; a different file restarts with “This is a different file. Starting a new upload.”). After `{RESUME_H}` or without engineering support: “Upload didn’t finish” + **Choose video**.

### 2.7 `/sell/:id` workspace afterwards
- Sections unchanged except: “Account details” = read-only summary + media slots view-only (+ the Continue/Edit button for draft/needs_information); “Messages & photos” is renamed **“Messages”** (old message photos still render in the thread).
- Seller cannot change media after submission except when staff request changes (needs_information).

---

## 3. `MediaSlot` card design and states

Card: rounded 0.85 rem, background `#0a2018`, 1 px border `#64947d`; preview area 4:3 (thumbnail slot in admin is 1:1). Title (strong, 1 rem), tag, help (0.85 rem muted `--muted`). Error text below the title in `#ffb7b1`, linked via `aria-describedby`. Actions are text buttons ≥ 44 px tall below the preview. Every state change is announced once through a dialog/page-level polite live region (“Profile ready”, “Video 50% uploaded” — progress announced at 25 % steps only).

| State | Preview area | Text | Actions |
|---|---|---|---|
| **Empty** | Dashed border, centered image/video glyph (28 px) and **“Add picture”**/**“Add video”**. The whole area is a `<label>` over a visually hidden `<input type=file accept=…>` → focus ring (3 px `#89efb0`) on the card via `:focus-within`. Desktop drag-and-drop highlights the card (solid accent border). | help line | (the area itself) |
| **Invalid (client)** | Empty style, danger border | “Choose a JPEG, PNG or WebP picture.” / “Picture is larger than {PIC_MB} MB.” / “Choose an MP4 or MOV video.” / “Video is larger than {VID_MB} MB.” / “Video is longer than {VID_MIN} min.” (duration checked when the browser can read metadata, otherwise server side) | area stays selectable |
| **Uploading** | Local preview dimmed (picture: local image; video: first frame from a local object URL when decodable, else video glyph + file name). Bottom bar: styled `<progress value>` (accent green). | “Uploading 42%” + for video “76 of 182 MB” | Video: **Pause**, **Cancel**. Picture: **Cancel** |
| **Paused** | Same, progress frozen | “Paused · 42%” or “Waiting for connection · 42%” (automatic) | **Resume**, **Cancel** |
| **Checking** | Preview, indeterminate progress | **“Checking file”** | **Remove** |
| **Check delayed** (scanner unavailable) | Preview | “Check delayed. We’ll keep trying.” | **Retry check**, **Remove** |
| **Ready** | Picture `object-fit: cover`; video poster + centered play glyph + duration chip “2:41”; small “Ready ✓” chip | — | **Replace**, **Remove** (+ admin: **View**) |
| **Rejected** | Danger border, warning glyph | **“Not accepted.”** + reason: “Unsupported or damaged file.” / “Too large.” / “Too long.” / “Failed the safety check.” | **Choose another**, **Remove** |
| **Upload stopped** (network/server error) | Preview, progress at last confirmed offset | “Upload stopped at 42%.” | **Retry** (continues), **Remove** |
| **Replacing** | Old ready preview stays visible, overlay progress | “Replacing… 30%” then “Checking file” | **Cancel replacement** (keeps old). If the new file fails/is rejected, old stays and the reason is shown with **Choose another** |
| **Removing** | Preview dimmed | “Removing…”; uncertain → “Removal not confirmed.” | **Retry removal** |

Rules: Remove has no confirmation (re-adding is easy); Replace opens the file chooser directly. Video ready state in the seller modal plays only from the local file during the same session (tap preview → native controls inline); after a reload it shows poster/duration without playback.

---

## 4. Admin

### 4.1 Submission review — “Seller media” (`/admin/submissions/:id`, Account details section)
- New block at the top of Account details, heading **“Seller media”**, same 4 slots in the same order and labels, read-only cards (2 × 2 on desktop, 1 column narrow).
- Each provided item: inline preview (picture via admin grant; video via `<video controls preload="metadata">` with poster), meta line “JPEG · 1.2 MB · 1080 × 2400” / “MP4 · 182 MB · 2:41”, buttons **View** (opens `MediaViewer` with the seller’s items; pictures zoomable) and **Download** (one click: requests a grant then starts the attachment download; button shows “Preparing…”, then returns to “Download”; error inline “Download failed. Try again.”).
- Empty: “Not provided”. Unfinished/checking/rejected seller items: “Not ready” / “Not accepted” with no download.
- Legacy submissions: quiet line “Earlier screenshots are in Messages.” (thread download buttons unchanged).

### 4.2 Listing editor — “Listing media” (`/admin/accounts/:id`, seller and PLAYORA listings)
- Section tab renamed **“Listing media”** for both kinds (was “Public images”/“Account images”).
- Desktop ≥ 1024 px: two columns — left **Listing media** (staff uploads, ~2/3), right **Seller originals** (seller listings only, ~1/3, sticky). Narrow: Seller originals becomes a closed disclosure **“Seller originals (3)”** above Listing media.
- **Listing media** slots (`MediaSlot`, admin variant, private until published):
  1. **Thumbnail** — square 1:1 preview with the card crop (object-position `center 25%`, as `immersive-card`). Help: “Shown on account cards.” Required to publish when any picture or video is set (publication blocker “Add a thumbnail.”).
  2. **Pictures 1–4** — 4:3 cards in order, each with `Ordering` Move up / Move down (Remove = slot Remove). Empty slots after the first empty one show compactly (“Add picture”), so the list reads as an ordered gallery. Help under heading: “Shown on the account page in this order.”
  3. **Video** — one slot, help “Plays in the account page viewer. MP4 or MOV, up to {VID_MB} MB.”
- Gallery rule on the public page: Pictures 1–4 then the video. The thumbnail is card-only; it appears in the detail gallery only when there are no pictures.
- **Seller originals**: the seller’s four items, each with preview, label, meta, **View** and **Download** (same as 4.1). No “use original” shortcut in this release (owner: staff download, edit, re-upload).
- Editing any media marks the draft dirty, clears “public reviewed” and the preview, exactly like other listing edits. The existing card preview in Preview & publication uses the Thumbnail. The broken preview path for PLAYORA artwork ids must be fixed as part of this work.
- Existing listings: cover → Thumbnail, other images → Pictures in their current order. If more than 4 remain, the extras show under **“Earlier pictures (2)”** with Remove only, and publishing a new revision is blocked with “Keep up to 4 pictures.” Published releases stay unchanged until staff republish.

---

## 5. Public account pages

### 5.1 Card indicator
- `AccountCard` with a video: chip top-left over the artwork (same construction as `.shop-region-badge`: `#0b2118cc` background, `#6d9c8270` border, 0.5 rem radius, min-height 1.875 rem) containing a champagne play glyph and visible text **“Video”**. It is part of the card’s readable text (not `aria-hidden`).

### 5.2 Detail gallery (looks as today)
- Main figure + numbered buttons + caption unchanged. The video is the last item: its button shows a play glyph + “Video” (width grows, height 44 px), `aria-label="Video"`.
- Main figure becomes activatable: the image is wrapped in a button (`cursor: zoom-in`, `aria-label="Open picture 2 in viewer"`); video item shows the poster with a 64 px centered play button (“Play video”) and duration chip. Caption: “Reviewed screenshot 2 of 5” / “Video · 2:41”.
- The “Enlarge screenshot” button is renamed **“View full screen”** and opens the viewer at the current item.
- No pictures and no video: existing empty state unchanged.

### 5.3 `MediaViewer` (lightbox)
- Native `<dialog>` via `showModal()` (top layer, inert background, Esc), full viewport, background `#02100af2`; page scroll locked while open (`overflow: hidden` on `html`), restored on close.
- **Top bar**: counter **“2 / 5”** (left; polite live text “Picture 2 of 5” / “Video, 5 of 5”), zoom group **−  Fit  +** (center; hidden for video), **Close ×** (right). All controls 44 × 44 px, `#0b2118cc` round buttons with `#6d9c82` border.
- **Stage**: current item centered, `object-fit: contain`, max the free area. Pictures load through `LoadingImage` frame; failure: “Picture unavailable”.
- **Previous / Next**: ≥ 768 px — 48 px circular buttons vertically centered at the left/right edges; < 768 px — in a bottom bar either side of the thumbnail strip. Navigation does not wrap (first: Previous disabled; last: Next disabled) so the counter stays meaningful. Zoom resets on navigation.
- **Thumbnail strip** (bottom): real thumbnails 64 px (56 px under 400 px), horizontal scroll when overflowing, current item outlined 2 px champagne `#e7c78a` with `aria-current="true"`; video thumbnail carries the play glyph. Buttons labelled “Picture 3” / “Video”.
- **Zoom — desktop**: click/tap on picture toggles Fit ↔ 2× centred on the pointer; Ctrl/⌘+wheel and trackpad pinch zoom continuously 1×–4×; drag pans when zoomed (`cursor: grab/grabbing`); − / + step by 0.5×; Fit resets. Plain wheel does not zoom.
- **Zoom — touch**: pinch 1×–4×; double-tap toggles 2.5× at the tap point; one-finger drag pans when zoomed; horizontal swipe navigates only at 1×; no swipe-to-close (Close button and Esc only). `touch-action: none` on the stage only.
- **Video item**: `<video controls playsinline preload="metadata" poster>`; no loop, not muted. Starts playing only when the viewer was opened by activating the video (play button/video thumbnail) — that is a user gesture; arriving at it via Previous/Next does not autoplay. Leaving the item or closing pauses it. Failure: “Video can’t play here.” + **Try again**.
- **Keyboard**: ← / → previous/next (ignored when focus is inside the video element so native seeking works), `+`/`=` zoom in, `-` zoom out, `0` fit, Home/End first/last, Esc close, Tab cycles inside the dialog.
- **Focus**: on open, focus goes to the stage (`tabIndex=-1`, labelled “Picture 2 of 5”) or to the video element for a video; on close, focus returns to the control that opened the viewer.
- **Close**: Close button, Esc, or click on the backdrop area outside the media and controls (not on the picture, never while panning).
- **Motion**: 150 ms opacity cross-fade between items and 120 ms zoom transition; under `prefers-reduced-motion: reduce` all changes are instant. No other motion.
- **Alt text**: pictures “{listing title} — picture 2”; video accessible name “{listing title} — video”. The listing description remains the text alternative; captions are not available for seller/staff video (recorded limitation).

---

## 6. News video block

### 6.1 Editor (`news/blocks.tsx`)
- New block type in “New block type”: **Video**. Legend “Block 4 · video”.
- Fields, matching the image block order and wording:
  1. **Video** — `MediaSlot` admin video variant (MP4/MOV, `{NEWS_VID_MB}` MB, `{NEWS_VID_MIN}` min).
  2. **Video description** (required) — help “What the video shows, for people who can’t watch it.”
  3. **Video attribution / rights** (required, same rule as images).
  4. **Caption** (optional).
  5. **Poster image (optional)** — existing `ArtworkUpload` purpose `inline`; help “Shown before playback. Default: first frame.”
- Save is allowed while uploading; **Publish** is blocked with block-level issues: “Upload a video.” / “Video is still uploading.” / “Video is still being checked.” / “Video wasn’t accepted. Replace it.” — same issue presentation and first-invalid focus as other block errors.
- The editor preview renders the public presentation below.

### 6.2 Public article (`news/content.tsx`)
- `<figure>` at article width: 16:9 frame (`object-fit: contain`, letterbox `#04100b`, radius 0.8 rem like images) with `<video controls playsinline preload="none" poster>`; no autoplay/loop/mute. Accessible name = Video description; figcaption “{caption} · {attribution}” exactly like images.
- No poster available: dark frame with centered play glyph.
- Failure: “Video unavailable.” inside the frame.

---

## 7. Copy list (final strings)

Seller: “Sell your account” · “Choose your game.” · “Sell your {Game} account” · steps “Account” / “Photos & video” / “Review” · “Step 2 of 3 · Photos & video” · “Account title” · “Only you and our team see this.” · “Notes (optional)” · “Anything a buyer should know. No login details.” · “Selling help” · “Requested changes” · “Hide your login, email and recovery details.” · “Pictures: JPEG, PNG or WebP, up to {PIC_MB} MB.” · slot titles/help in §2.4 · “Required” · “Add picture” / “Add video” · “Continue” · “Back” · “Edit” · “Submit for review” / “Resubmit for review” · “Submitted for review.” · “Continue selling” / “Edit and resubmit” · “Saving…” / “Draft saved” / “Not saved · Retry” · state texts in §3 · close prompts in §2.6 · “Earlier screenshots stay in Messages.” Preserved verbatim: the permission checkbox text and existing uncertain-request recovery copy.

Admin: “Seller media” · “Seller originals” · “Listing media” · “Thumbnail” · “Shown on account cards.” · “Pictures” · “Shown on the account page in this order.” · “Video” · “View” · “Download” · “Preparing…” · “Download failed. Try again.” · “Not provided” · “Not ready” · “Earlier pictures” · “Keep up to 4 pictures.” · “Add a thumbnail.”

Public: “Video” (chip/button) · “Open picture 2 in viewer” · “View full screen” · “Play video” · “2 / 5” · “Previous” · “Next” · “Zoom in” · “Zoom out” · “Fit to screen” · “Close viewer” · “Picture unavailable” · “Video can’t play here.” · “Try again” · “Video unavailable.”

---

## 8. Accessibility and responsiveness checklist (acceptance criteria)
- Every control ≥ 44 × 44 px; visible focus on file-input cards via `:focus-within`.
- Dialogs/viewer: native modal focus trap, Esc, focus return, background inert, scroll lock.
- Errors: inline + summary, first-invalid focus, `aria-invalid`/`aria-describedby` on the slot input.
- Status: one polite live region per dialog/page; progress announced at 25 % steps; no announcement storms.
- Reduced motion via OS only; no motion controls added.
- No horizontal page scroll at 320, 390, 768, 1280 px; the viewer thumbnail strip scrolls inside itself.
- Text zoom 200 %: dialog footer and stepper remain usable (stepper falls back to the text form).

---

## 9. Rendered states to capture for review rounds

Viewports: 320 × 640, 390 × 844 (touch emulation), 768 × 1024, 1280 × 800. Chromium for all; WebKit for the dialog, file cards and viewer at 390 and 1280. Plus one OS reduced-motion run of the viewer and dialog step change, and one 200 % text-zoom run of the sell dialog at 1280.

Seller (`/sell/new`, `/sell/:id`):
1. Game tile grid (320, 1280); `?slug=` auto-open.
2. Step 1 empty, with validation errors (summary + focus), long intake form scrolled with sticky footer (320), needs-information callout.
3. Step 2 all empty; Profile-required error; each slot state: invalid type/size, uploading (picture and video with MB text), paused/waiting-for-connection, checking, check delayed, ready (picture, video with poster/duration), rejected, upload stopped, replacing, removing-uncertain — at 320 (one column) and 1280 (2 × 2).
4. Step 3 review complete; with blocking problems (summary); submit success landing on overview with focus.
5. Close prompts: unsaved changes; upload in progress.
6. Reopened draft with stopped video (“Choose the same file”) and with expired resume.
7. Session-changed recovery panel.
8. `/sell/:id` details read-only with media (submitted) and Continue button (draft).

Admin:
9. Submission Seller media: all four provided (picture previews, inline video), partial (Not provided / Not ready), download preparing/failed, viewer opened from it.
10. Listing editor Listing media: empty; thumbnail + 4 pictures + video ready; ordering after Move up (focus retained); uploading video; publication blocker “Add a thumbnail.” / “Keep up to 4 pictures.”; legacy listing with Earlier pictures; Seller originals side column (1280) and disclosure (390); PLAYORA-owned listing (no originals); card preview with thumbnail.

Public:
11. Account card with Video chip (immersive grid 390/1280) and without.
12. Detail gallery: pictures only; pictures + video (video button, poster main figure); video only; no media.
13. Viewer: picture fit; zoomed 2× and panned; at 4× max; first item (Previous disabled); last item video playing; video failure; picture failure; thumbnail strip overflow at 320; keyboard focus on each control; reduced motion.

News:
14. Editor video block: empty, uploading, checking, ready with poster, publish blocked issues, missing description error.
15. Public article video: with poster, without poster, failure, mobile 320.

Review verdict format follows `docs/redesign/DESIGN_CHANGE_GATE.md` (FAIL with findings / BLOCKED / PASS). Missing browser/device evidence is a limit, not a pass.

## 10. Recorded limitations / open items for the owner
- Captions for uploaded videos are not provided; the listing description / video description is the text alternative.
- Slot labels are the owner’s MLBB-oriented set for all games; per-game labels are out of scope.
- “Use the seller’s original without re-upload” is intentionally not offered.
- Resuming an interrupted video requires re-choosing the same file (browsers cannot keep file access across reloads).
