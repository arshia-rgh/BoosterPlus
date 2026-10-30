# MEDIA211 — design change gate record

30 October 2026. Gate: [DESIGN_CHANGE_GATE](../DESIGN_CHANGE_GATE.md). Reviewer: independent senior UI/UX designer agent (separate from the implementer). Tracking: [media delivery](../../media-delivery-2026-10-30.md).

## Scope

- Staff video cards (listing media editor and news video block, shared `MediaSlot`): streaming notes (warnings only, owner decision) above 5 Mbit/s, above 2.5 Mbit/s and for a checked video whose length can’t be read; in-browser conversion status “Optimizing for streaming… N%” with 25 % announcements; the preview plays the converted file.
- Customer article video frame (`news/news.css`): portrait videos pillarbox inside the 16:9 frame instead of being cropped.
- Not in scope: customer listing gallery and viewer (unchanged; viewer portrait sizing verified in MEDIA202).

## Rounds

1. **FAIL** — M211-D-01 (Low/Medium): with the then-planned publication refusal, the news card would show the refusal twice in two styles and wordings; news states lacked captures. Listing card, copy and blocker label passed.
2. Scope changed by the owner to **warn only** (no refusal, no blocker) and in-browser conversion. **FAIL** — M211-D-02 (Low): “· 0 of N MB” frozen during conversion; M211-D-03 (Low): no progress announcements during conversion. Heavy/advisory notes, optimizing hierarchy, Ready ✓ transition and the portrait frame fix passed.
3. Fixes: no size suffix while optimizing; “Video 25 / 50 / 75% optimized” announcements; clearer “This video’s length can’t be read…”. **PASS — no remaining actionable findings in this scope** (verified against the final captures and source).

## Evidence

Server runs on isolated synthetic fixtures: Desktop Chrome 1280 px and Pixel 7 (412 css px) in the persisted editor/customer journey; fixture surfaces at 390 and 1280 px with no horizontal overflow and zero axe violations; component test for the optimizing status and announcements. Captures under the ignored `.cache/media211/captures-r5/` and `captures-r7/`.

## Limits

No WebKit/Safari evidence for the editor flow (Chromium desktop and Pixel 7 emulation only); unreadable-length and combined codec+heavy notes are text variants of the verified component and were not separately rendered. Passing means no remaining actionable findings in this scope, not that no issue exists.
