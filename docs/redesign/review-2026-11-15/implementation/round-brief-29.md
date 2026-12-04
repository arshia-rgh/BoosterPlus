# Round 29 brief · build 32

27 November 2026. Build 32 is build 31 plus thirteen defect fixes. The repository's own browser suite found them during release preparation (`release-prep.md`). Each was approved by the coordinator and proven on B's private build. Details are in `R28-B/e2e/defects.md` and `R28-B-build32.md`.

This round checks that the fixes are right and that nothing else moved.

## Build

The review servers were restarted on build 32 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-333072de` | `root-Bf1fyo_a` |
| 5302 admin | `manifest-8a327bed` | `root-F4j2xstW` |
| 5303 booster | `manifest-7721e37e` | `root-C7oQplLL` |

**Fixture change:** the collector-account description now reads "412 skins, ownership verified.", matching its plate (impeccable's round-28 note 3).

## Part 1 · The fixes

| ID | Where | Fix | Check |
|---|---|---|---|
| D1 | Home h1 | `overflow-wrap: anywhere` on `.home-title` | At 320 px with 200% text, no sideways scroll. The h1 may break mid-word only there (coordinator ruling). At 100%, line breaks are unchanged at every width. |
| D1b | Home and hub service rows | em-based container query (`< 12em`) puts the text under the picture | At 100%, rows are identical to build 31 at 320, 390, 768, 1024 and 1440. At 320/200%, no scroll and no mid-word break. |
| D2 | Record and page section headings (14 components: news, shop, accounts and seller workspaces) | h3 → `h2.section-heading`, h4 → `h3.subsection-heading`, same look | axe `heading-order` is clean, and the headings look unchanged. |
| D4 | Record drafts (`ui/record-drafts.tsx`) | The leave guard is armed synchronously | Back right after typing in a record dialog still asks before the draft is lost. |
| D5 | Customer wallet top-up | The "Your top-up" dialog opens when the result is terms review | Status and "Contact support" are shown. Amounts are unchanged. |
| D6 | Admin person wallet below 768 | `PhoneEditNote` on Grant spending credit | It matches the other locked finance decisions. |
| D7 | Admin data tables from 1280 | A long primary cell wraps | No page overflow, and the sticky header works. |
| D8 | Purchase review below 768 | One scroll surface: the header scrolls, the pay footer is sticky | At 320×800/200%, the body gets at least half the viewport. At 1024×600, unchanged. |
| D9 | `/sell/new` step 1 | The stray fieldset frame is removed on the page | "Save and add photos" aligns with the form body. |
| D10 | Custom boost ladder, paused service (A) | The stops are inert and `aria-disabled` inside a disabled fieldset | With the service paused at 1280, click or Space/Enter doesn't change the climb. It doesn't dim during hydration (A measured 0 dimmed frames). |
| D11 | Custom boost Continue, paused service | `aria-disabled` and described by the paused note; a press focuses the note | No navigation. |
| D12 | Legacy `/games/:slug/services/missing` | Has a `<title>` and noindex | axe `document-title` clean. |
| D13 | Customer overview "Start with a game" | One `nav` landmark, with a labelled list per game | axe `landmark-unique` clean, and it looks unchanged. |
| D14 | `/games` directory rows | Same em container-query pattern as D1b | At 100%, identical to build 31. At 320/200%, no scroll. |

D3 needed no product change: the second h1 was a fixture artefact.

## Part 2 · Regression smoke

Check that everything else is as in build 31:
- money is unchanged and champagne;
- the jade-on-state sweep finds 0;
- the featured plates (AF2) are as in round 28;
- the rank-up moment and the coins (A) are unchanged;
- CLS is 0 on cold loads of the changed routes.

## Known, don't fail

- The hub's Shop "10+ items" line and the wallet chip shift are known follow-ups (round 28).
- WebKit wasn't checked for the container-query em locally.
- The home h1 mid-word break at 320/200% is accepted (D1 ruling).

## Where to write

Write `<your folder>/review-round-29.md`, ending AGREE or OBJECT with findings, then message the coordinator. Read-only. No GPU is needed for reviewers. A decides whether the coin needs a timing check after D10, which touches the ladder that hosts the endpoint medallions.
