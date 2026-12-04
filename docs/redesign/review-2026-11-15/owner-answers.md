# Owner answers, 15 November 2026

The owner's answers to `owner-decisions.md` (D1–D13) and `assets.md` (requests 1–8), given in chat with the parent session, one at a time. Each entry records the option the owner chose, worded as in the question put to them.

| # | Decision | Owner's answer |
|---|---|---|
| D1 | Continue while the climb isn't valid | **Greyed out but works** (dimmed, still pressable and keyboard-reachable; pressing jumps to the fix message) |
| D2 | Rank emblem sizes on the picker | **56 / 72 / 80 px** desktop, 40 / 56 / 64 tablet, emblems ≥ 84 px apart |
| D3 | Switch label | **Now / Goal** |
| D4 | Service links in the homepage top section | **Yes, a quiet text row** |
| D5 | "From USD …" fallback in the homepage top section | **No price line** (only the visitor's own estimate; nothing when none can be shown) |
| D6 | Homepage headline | **"Rank boosts, diamonds and accounts for Mobile Legends."** |
| D7 | Commissioned product pictures for service cards | **Allowed, each one approved by the owner** (text until then) |
| D8 | Check mark after a step fill | **Just appears** (no motion of its own) |
| D9 | Shop and account orders on completion | **Plain status change** with a still check mark; only boosts get a completion fill |
| D10 | 3D emblem size limits (only if 3D is approved) | **60 KB per emblem, 600 KB total**, first view ≤ 130 KB |
| D11 | Skip button on the optional intro clip | **No Skip button**; any click, key, scroll or touch ends it |
| D13 | "Where you play" on the custom boost form | **One combined question**, servers grouped by region, plus "Other / not listed"; must be confirmed against the live catalog |

## Assets

| # | Request | Owner's answer |
|---|---|---|
| 1 | Rank emblem set (ten ranks), rights | **(A) Licensed, may be re-exported**: the current emblems are the owner's own or licensed for commercial use, and may be re-exported at higher quality |
| 1 | Rank emblem set, request | **Approve** (path A: re-export the current set to the spec; no originals drawn) |
| 2 | Item pictures for passes, bundles and diamond tiers | **Approve** |
| 3 | Game key art as a small thumbnail (≤ 160 × 90) | **Owner will supply** the licensed file |
| 4 | Short intro clip (≤ 4 s) | **Decline** |
| 5 | 3D emblem coins | **Decide after a side-by-side**: build the flat ladder first, show the owner the 3D and flat versions next to each other, then approve or drop. No coins are made before that approval |
| 6 | Lighting file for the 3D coins | Follows 5: built-in `RoomEnvironment` lighting by default; an HDR file only if 5 is approved and the side-by-side finds the rims flat |
| 7 | Accounts service-card picture | **Approve** (the owner approves the picture before it is used; text card until then) |
| 8 | Scroll-controlled story video | **Decline** |

D12 (scroll-video quality settings) no longer applies, because request 8 is declined. D11's answer ("no Skip button") stays on record but has nothing to apply to while request 4 is declined.

**Producer for approved requests:** the owner's own agent or tool. The owner produces the files and supplies them, and the parent checks each file against its spec in `assets.md` before use. Nothing is generated or downloaded by the review sessions or the implementers.

## Other owner approvals (from `implementation-plan.md`)

| # | Question | Owner's answer |
|---|---|---|
| OA-1 | Retarget the three check scripts that test the removed story and scenes: (a) money check becomes "no motion on any price or amount"; (b) lifecycle check targets the routes that keep a 3D slot, or "no 3D anywhere" if 3D is dropped; (c) scene budget stops expecting the removed scenes | **Approved.** Every numeric limit stays unchanged |
| OA-2 | 3D medallions against the flat ladder | To be decided by the owner at the side-by-side (see asset 5) |
| OA-3 | Budget increases | Not asked; any increase still needs a separate owner decision |
| OA-4 | Deleting retired files | Not asked; retired files stay on disk, unimported |

## Backend changes (owner, 15 November 2026)

The owner said: "for the needed changes of bakcend, let another session do and fix it, because we need it for sure". For the needs-backend items in `implementation-plan.md` §6.1, this lifts the review's "no backend or API changes" rule, and the work goes to a separate session. The items are:
- R-075 and R-076: an order title in the customer order summary;
- R-090: customer and assigned-booster display names in the admin order summary;
- R-093: the service name and rank route on booster assignment and earnings list items;
- R-020: confirming that signed-out estimates work.

Every other rule still holds: no commits, pushes, deployments or live tests; money, auth and privacy behaviour unchanged; explicit SQL migrations only, with the owner asked before any schema change.

## Asset prompts and emblem rights (owner, 15 November 2026)

The owner was shown `asset-prompts.md` and the repository record saying the current rank emblems came from a fan blog and boostmlbb.pro, with the artwork belonging to Moonton. The owner replied: "The file is ok and i approve it, dont worry". The parent records this as two things: approval of `asset-prompts.md`, including the size targets the helper added, and the owner's own confirmation that the emblem rights are covered. The owner's agent produces the files. Implementation continues with placeholders until they arrive.

## Moonton images (owner, 15 November 2026)

The owner said: "it is ok to use moonton assets we dont need to have licensor, the moonton itself is ok to use the moonton images". `asset-prompts.md` is updated to match: the emblem section's rights note and routes no longer ask for a licensor or for written confirmation. Route A1 now takes the highest-resolution official Moonton originals. The key-art prompt allows official Moonton art, including the repository's `game-mlbb-1536.jpg`.

## Plan decisions D14–D16 (owner, 15 November 2026)

| # | Decision | Owner's answer |
|---|---|---|
| D14 | Same-family climb: how the two ends are told apart | **Two rings plus one line**: a neutral ring for the current rank, a jade ring for the goal, one label "Epic V ★0 → Epic I ★3" |
| D15 | Stars-only Mythic climb | **Small filled bar**, in proportion to the stars climbed |
| D16 | Phone rank sheet layout | **5 × 2 grid**, five across, two rows, the name under each emblem |

## Asset 7 final (owner, 19 November 2026)

The owner was shown `07-accounts-card/checks/card-preview.png` (Draft 1, cleaned up) and replied **"Approve it"**. The Accounts card picture may now be used on the Accounts service card. The commercial-use check of the owner's Krea plan for assets 2 and 7 is still the owner's to confirm before anything goes live.

## Picture audit questions (owner, 19 November 2026)

From `asset-audit.md`:

| # | Question | Owner's answer |
|---|---|---|
| A-Q1 | Wordmark on the share image | Not asked: no wordmark, by the asset rules (no logos in pictures) |
| A-Q2 | About 650 retired pictures (~42 MB, including Valve, Riot and Blizzard character art) are still downloadable from the public folders | **Leave them public.** Nothing is moved |
| A-Q3 | Source of the asset 3 game thumbnail: `game-mlbb-1536.jpg` is recorded as AI-generated ("Generated Miya / Mobile Legends fan illustration", `docs/redesign/ASSETS.md`), not official Moonton key art | The owner asked to see the file first: `frontend/public/catalog-assets/game-mlbb-1536.jpg` (1536 × 1024, generated from `docs/redesign/design/assets/game-mlbb.png`). **Open** |
| A-Q4 | Violet gems in the Mythic and Mythical Immortal emblems | Covered by the owner's earlier "dont worry" on the emblems: accepted as the licensed art |
| A-Q5 | Game art at 64 × 64 in the header "Games" menu, outside the places R-001 and R-039 allow | **Keep the art.** This is an owner decision that overrides R-001 and R-039 for the Games menu only |
| A-Q6 | Three AI-generated knight pictures named as package art in the live MLBB catalog | **Ignore them.** Package pages and cards skip pictures bundled under `/catalog-assets/`, as the shop cards do |

New asset requests 8 (social share image, generated with Krea, used only after the owner approves the final) and 9 (app icons, a plain export of the existing P symbol) were sent to the `assets-krea` session under the owner's instruction to "generate specially high quality very beatiful assets if needed".

## Asset 3 producer change (owner, 19 November 2026)

The owner said: "Let krea session generate those that i told you i will supply it ... the krea is responsible of those too". Asset 3, the game thumbnail of at most 160 × 90 (@2x 320 × 180), is now generated with Krea by the `assets-krea` session instead of being supplied by the owner. It replaces the earlier "I'll supply it" and settles A-Q3: `game-mlbb-1536.jpg` is not used for the thumbnail.

Constraints, from the rules that still hold: an original picture with no Moonton or Mobile Legends characters, logos or art, no other games' art, no text and no violet. Drafts go to the owner first, and the final is used only after the owner approves it.

Owner follow-up on asset 3 (19 November 2026): **"It should be obvious that it is for mlbb."** It goes to the Krea session as follows:
- make it recognisable through the licensed rank emblems (asset 1, composited and not regenerated);
- an original three-lane 5v5 battleground with blue and red bases, evoked but not traced from the real map;
- no Moonton heroes, logo, UI or map art unless the owner first confirms rights to them.

## Asset 8 final (owner, 19 November 2026)

In the `assets-krea` session, the owner was asked "Do you approve the final share image (08-share-image/checks/share-preview.png)?" and replied "Approve it". This is recorded in `08-share-image/HANDOVER.md` and reported to the parent by that session. The share image `web/playora-share-v2.jpg` may replace the current `og:image`.

## Asset 3 final (owner, 19 November 2026)

In the `assets-krea` session the owner was asked "Do you approve the final game thumbnail (03-game-thumbnail/checks/thumb-preview.png)?" and replied "Approve it" (recorded in `03-game-thumbnail/HANDOVER.md`). The generated thumbnail replaces the MLBB game art on the hub, the directory and the header Games menu.

## Round 8 follow-up (20 November 2026)

| Ref | Question | Answer |
|---|---|---|
| D17 | The completed-boost fill on a one-rank climb (e.g. Legend → Mythic) shows only about 31 px of visible motion for about 50 ms at 1440, because the emblem rings cover most of the gap (threejs design note, uxpro N-2) | **Keep it as is.** The agreed R-079 spec stands; reviewers don't fail it |
| OA-2 (step) | 3D coins side-by-side (20 November): as built, each coin reads as a pale disc behind the emblem | **"Try a darker plate"** first: A darkens the plate close to the panel, B rebuilds the flagged review build, A recaptures; the owner then decides OA-2 |
| OA-2 | 3D endpoint medallions, after the darker-plate side-by-side (20 November) | **"Ship 3D coins."** The procedural coins the owner saw ship: darker plate, steel rim, unlit asset-1 face, room lighting (the default look). No glTF files: asset 5 is not commissioned (three's glTF loader would exceed R-018's 130 KB cap) and asset 6 (HDR) is not needed. Full tier only; never below Full, under reduced motion (device or setting), or in staff apps. Caps D10 / R-018 unchanged |

## Remaining backend items (owner, 23 November 2026)

The owner asked "dont need backend changes ? we had a backend implementer session also, you can tell him to do them if need". That extends the 15 November backend authorization to the two items still open:
- fixed packages being called "Custom rank boost" in booster and earnings reads and on the admin order record;
- a customer name in the admin alerts read.

The earlier backend session no longer appears in the session list, so a new backend session does the work. The 15 November rules still apply:
- no commits, pushes, deployments or live tests;
- money, auth and privacy behaviour unchanged;
- explicit SQL migrations only, and the owner is asked before any schema change.

## Featured offer plate data (owner, 27 November 2026)

The owner said: "let the backend session do the backend things". The package-name item ("Custom rank boost") was already done on 23 November, so the one backend item left is AF2: featured offers carry no rank or amount data, so their plates read it from the title. The backend session adds optional, public-safe plate fields to the promotion items under the 15 and 23 November rules:
- no commits, pushes, deployments or live tests;
- money, auth and privacy behaviour unchanged;
- no schema change without the owner's approval.
- 27 Nov: owner "Yes, use that server": persisted-backend journeys may run in the production host's isolated qualification area (/srv/playora-qualification), never against live data.
