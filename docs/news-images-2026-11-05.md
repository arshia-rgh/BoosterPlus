# News images — 5 November 2026

The owner asked for news images to be fixed and for pictures on news pages to open like published account pictures.

A first attempt moved news card covers above the text. After seeing the before and after, the owner rejected it: "the current news card which the texts are overlay in the thumbnail is perfect and i want to keep it". The cards were put back exactly as deployed. The owner's actual request was: "when entered the detail of that news, the images should be complete and not being cutted some if it and also the open image that need to be available inside the details of news".

Keep the overlay news cards. Do not change them without a new owner decision.

## Cause

Cover uploads were cropped to 16:9 at upload using the chosen focal point, and the original was not kept. The article page could only show that crop.

## Result

- Cover uploads also store a `full` version, up to 2048 pixels on the long edge and never cropped. The article page hero and the viewer use it. News cards and other small placements keep their crops.
- Images without a `full` version are served their `wide` version. Inline images are never cropped, so this is the complete image for them. No schema change or migration.
- **Covers uploaded before this release stay cropped until someone uploads the original again, because their originals were never kept.** Uploading gives a new image, and the article must then be republished through the normal editor.
- The empty band under the article hero is gone.
- Hero, image blocks and image rows open the shared viewer as one set in reading order, from an overlay button named "Open picture N in viewer" with a corner expand chip. The viewer shows the exact caption and credit, and returns focus to the opener. Admin preview uses admin addresses. Videos stay inline.
- A failed picture has no opener on the page, stays in the set and shows "Picture unavailable".
- The shared viewer also changes for account pictures: a single picture hides the counter and navigation, and the keyboard focus outline is inset.
- Media backups include the `full` version.

## Review rounds

Two independent designers reviewed this. The first failed two minor viewer findings and an outline fix that lost on specificity. The second failed phone padding in the rejected card layout, which no longer applies. After the owner's decision, the first designer failed the complete hero for sending phones a full-size image at the top of the page; a 1024-pixel `full-small` version fixed it, and that designer then passed the whole change. The second designer's pass predates the reversal, so it covers only the viewer and hero parts that remain.

## Evidence

Private evidence: `/srv/playora-qualification/news227/`.

- An isolated run with a real database, storage and scanner passed the real upload, publication and visibility, failure, and complete-version scenarios. That run covers staff access to `full`; public `full` and `full-small` should be checked on the live site after deployment.
- Passed on the server on the final code: format, type check, lint on changed files, build and budgets, 37 component files (268 cases), `test:portals` and `workspace-chrome`, plus artwork and recovery unit tests.
- Shop, account and boost cards were byte-identical to current code in the comparison captures. News cards use the deployed code; decoded captures differed only by image-load noise, with no layout change.

## Failures retained

`immersive-cards.spec.ts` fails ten runs: shop and news card bounds at 820 and 1440 pixels and "keyboard card navigation", at both projects. The same ten fail on the code before this work, and the cause was not investigated, so the bounds failures may be a real existing issue. `media-playback.spec.ts` needs the full identity environment and did not run; 148 `media202-review` cases skipped in this setup. A first artwork unit test failed because its oversized source image was refused before reaching the skip logic; that logic is now tested directly.

## Limits

Not observed: a real upload through the admin screen, a real admin preview render, real devices, other browsers, or hover. Tall images shift the page as they load, because the frame is 16:9 until the real shape is known. The caption is a tab stop even when short. An unusually large transparent cover skips its complete version and serves its crop instead of refusing the upload.

## Content notes for the owner

Third-party `t.me` watermarks are inside the Grock and Lancelot source images.
