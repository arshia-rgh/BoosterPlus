# Total skins on sell and listing forms — 5 November 2026

The owner asked for a separate total skin count: "the total skins are not the sum of skin groups". Sellers enter it on the sell form, and staff preparing a listing fill it from the seller's answer or by hand, like the other summary fields. A senior UI/UX designer decided the design and reviewed the final sell and account forms over three rounds until PASS.

Status: deployed and published. MLBB catalog version 367 (editor draft revision 368) is live with the Total skins field. Staff still need to enter totals on existing listings.

MLBB publication: the saved draft was first compared with live version 363 and was byte-identical, so no unpublished edits went out with this change. After editing, the only differences were the new field, its mapping, four help texts and the Matches unit. The owner signed in through the normal admin sign-in and approved the edit with the deployment. Claude ticked the publication review confirmation on that comparison, since rank data, prices and promises were unchanged from the version the owner had already published. No extra verification dialog opened. Drafts already started keep their pinned version. The live sell form itself was not opened signed in, because no customer session was used; the public catalog read shows the field, order and help text.

## Delivery

TOTAL228: signed `a60abdf24dd474044f802adfffbe7b2cc8581e66` is live at unchanged schema 60, with no migration, after the owner replied "Yes, deploy it" to "Deploy a60abdf and then make the MLBB catalog edit?"; that approval is consumed for the deployment. Exact CI `42108515579`, image build and scans `42117199136`, signature and scanner controls, preflight, activation and final verification passed, with all services healthy. Activation took about two and a half minutes. An independent senior engineering review of the release helpers and release risk passed with low notes.

Thirty of 30 anonymous read-only live browser cases passed at 390, 820 and 1440 pixels, with no blocked writes and no page errors: account cards and detail pages, no mid-word breaks, the two-by-two facts panel, "Skin collection · 8 listed", and signed-out sell, admin and pro pages. Live cards read "Not Specified". No one signed in, so the sell form and admin listing form were seen only on fixtures, and no listing was changed.

No pre-release backup was taken, under the standing pause. The last good recovery point is about 00:46 Tehran on 6 November and its restore is untested. Active manifest `/srv/playora/releases/a60abdf/deployment.env`; next-release baseline `/srv/playora/releases/a60abdf/release-state.json`. Previous signed `420cb05` is retained, application rollback remains unqualified, a forward fix may be required, and production must never migrate down. Private release evidence: `.cache/total228/` and `/srv/playora-qualification/total228/`.

Known gap from the engineering review, display only: a buyer who purchases a listing with no total after this release sees "Not specified" at review, but the accepted record then shows the group sum, because it cannot tell old records from new ones. Entering totals on existing listings avoids it.

## What changed

- Listings have an optional public `skin_count`, a whole number from 0 to 10,000, independent of the skin groups. There is no migration: it is part of the listing document.
- Intake summaries can map a `skin_count` integer field. Older pinned releases omit the key, and it stays out of stored JSON when unmapped, so their answers and hashes are unchanged.
- The admin listing editor has **Total skins** after Hero count. "Use seller's summary for review" copies the seller's number, including 0. A blank or older seller answer leaves staff's value alone.
- The groups are a partial list. Staff see "Skins named below: 37 of 412". A total lower than the named skins is refused on save and publish, in the browser and on the server. The named count is the sum of group quantities, because a name may be an associated hero that repeats across groups.
- "Confirm this account has no skins" sets the total to 0. "Mark skin details as not known" removes the groups and keeps a positive total, but clears a total of 0, which would otherwise still tell buyers there are no skins.
- The catalog editor has a **Total skins field** mapping after Hero count field.

## What buyers see

| Total | Groups | Skins fact | Collection heading |
|---|---|---|---|
| 412 | 37 | 412 | Skin collection · 37 of 412 listed |
| 412 | none or empty | 412 | no collection section |
| blank | 37 | Not specified | Skin collection · 37 listed |
| 0, or blank with an explicitly empty collection | empty | 0 | Skin collection, "This account has no skins." |
| 0 | none | 0 | no collection section |
| blank | none | Not specified, or a legacy Skins attribute | no collection section |

**Existing published listings show "Not specified" until staff enter a total.** The old figure was a partial sum shown as a total, which the owner says is wrong. Buyers' accepted records are not rewritten: an older record with no total keeps the sum and the plain heading its buyer saw.

The account detail panel's four facts now sit two by two unless the panel is wide enough for each value to fit whole, because "Not specified" broke mid-word in four columns. The empty Skin collection now spans the sell form instead of sitting in half a column.

## MLBB catalog edit, published as version 367

New submissions use the new version, and pinned drafts keep theirs.

1. Add an account attribute directly before Skin collection: label `Total skins`, help `All skins on the account. Enter 0 if there are none.`, type integer, stage order, required, min 0, max 10000, step 1.
2. In "Fields for the public account summary", set **Total skins field** to it.
3. Skin collection (`attribute_3`) help: `List the skins you'd like to highlight. You don't need to list them all.`
4. Highest rank (`attribute_2`) help: `What is your account's highest rank?`
5. Collector rank (`attribute_4`) help: `What is your collector rank?`
6. Matches (`attribute_5`) help: `Your total ranked matches.` Clear its unit, currently `1`, which shows as "Matches · 1".

## Evidence and limits

Server-only focused checks under `/srv/playora-qualification/skin228/` on Chromium fixtures, plus one isolated persisted database scenario. No full gate, local application tests, live publication, purchase or message tests. No WebKit, physical device or screen-reader evidence. The review record is `docs/redesign/reviews/TOTAL_SKINS_2026-11-05.md`.

Failures retained in `s1/attempt1` to `attempt5`: formatting and lint on the first draft, and a Go run missing `docs/catalog` from the snapshot. Unit and browser runs found two real defects, both fixed: an accepted record lost its plain heading, because the flag did not reach the description section, and a saved lower-total error stayed after the groups were corrected. Three browser cases failed once each at 320 pixels and passed unchanged on rerun: a selling-flow step and two first-page loads. Their cause was not established; slow first page loads fit the two waits, but this is unproven. The persisted scenario failed twice before starting any application check, on stray macOS metadata files in the copied source and on busy test ports, then passed on an unchanged rerun. The first normal commit hook stopped at lint because this task's Go checks had run as root and left 8,674 root-owned files in the shared compiler cache; they were returned to the `playora` user, and later runs use that user.

Older application code ignores `skin_count` and shows the group sum again. Application rollback remains unqualified in general.
