# News images — 5 November 2026

The owner said "the news thumbnail are not good" and asked for news images to open "like the each published account images". Two independent senior designers decided and reviewed this to PASS. Not deployed yet.

## What was wrong

News cards used a 640x400 image cropped and upscaled into a 411-pixel square, with a dark overlay over the lower half, so about 37% of the width was cut and the copy covered the rest. Article images could not be opened, and the article hero had an empty band below it.

## Result

- News list and related cards show the whole 16:9 cover above the copy, using the 800x450 `wide-small` rendition. Border, radius, type and link stay the same as other cards. Shop, account and package cards are unchanged, and a card with no cover keeps its 16:9 frame and "Artwork unavailable".
- The hero band is gone, and article pictures keep their own shape.
- Hero, image blocks and image rows open the shared viewer as one set in reading order, from an overlay button named "Open picture N in viewer" with a corner expand chip. The viewer loads `wide` and `thumb`, shows the exact caption and credit, and returns focus to the opener. Admin preview uses admin addresses. Videos stay inline.
- A failed picture has no opener on the page, stays in the set and shows "Picture unavailable". The account viewer gains two changes: a single picture hides the counter and navigation, and the keyboard focus outline is inset so it no longer reads as two stray bars.

## Review rounds

1. First designer: decisions, then FAIL on two minor viewer findings and a missing single-picture capture; then FAIL because the outline fix lost on specificity; the corrected rule met that designer's stated pass condition.
2. Second designer, working independently: FAIL because the news copy padding overrode the phone rule, breaking words at 200% text; fixed with `padding-block`; then PASS.

## Evidence

Private evidence: `/srv/playora-qualification/news227/`. Real components with the real live news artwork in a fixture article, in Chromium, at 320, 390, 820 and 1440 pixels.

Passed on the server: format, type check, lint on changed files, build and budgets, 34 component files (258 cases), `test:portals`, `workspace-chrome` and the runnable `media202-review` cases, plus the news cases in `immersive-cards.spec.ts`, which failed on the previous code.

## Failures retained

`immersive-cards.spec.ts` still fails six runs: shop card bounds at 820 and 1440 pixels and "keyboard card navigation", at both projects. All six fail identically on the previous code in this setup, and the cause was not investigated, so the shop bounds failure may be a real existing issue. `media-playback.spec.ts` needs the full identity environment and did not run; 148 `media202-review` cases skipped in this setup.

## Limits

Not observed: a real admin preview render (a component test covers its addresses), real devices, other browsers, hover and layout shift. An image row of mixed shapes was not rendered. Tall images shift the page when they load, because the frame is 16:9 until the real shape is known. The caption is a tab stop even when short. At 320 pixels and 200% text, titles still break mid-word without overflowing.

## Content notes for the owner

Covers are stored only as cropped renditions, so the Lancelot cover stays cut until someone re-uploads it. Third-party `t.me` watermarks in the Grock and Lancelot source images are now more visible.
