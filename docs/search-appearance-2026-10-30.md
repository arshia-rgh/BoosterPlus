# SEO204 — search appearance and public discovery

Owner request: 30 October 2026. Implement the existing-logo favicon, clearer title and description, truthful brand information and sitemap; usual reviews and server-only focused checks, then prepare deployment. Activation is not authorized by this task. Initial parent: `50cd50c` (MEDIA203 sell-dialog validation). During qualification the separate MEDIA203 delivery finished and documentation commit `c7cf53b` advanced main without code changes; the SEO release will be based on that completed delivery.

## Scope and decisions

- Existing `playora-symbol.svg` geometry/colors preserved. Export 96px PNG, ICO (16/32/48 PNG entries), and 512px organization logo using the server browser. No AI-generated replacement/logo redesign.
- Homepage title: **PLAYORA Games | Game Top-Ups, Boosting & Accounts**. Description: **Shop game top-ups, explore boosting services and browse game accounts at PLAYORA Games. See available games, prices and delivery details.** Consistent Open Graph title/description/site name; existing share artwork retained.
- Resolve canonical authority from valid trusted `PUBLIC_SITE_ORIGIN` or existing `PUBLIC_ORIGIN`; conflicting or invalid configuration emits no guessed identity and sitemaps fail 503. Never use request/forwarded host. Homepage canonical and WebSite/Organization identity with nonce and escaped JSON; no invented legal identity, reviews, social accounts, contact data or affiliation claims. Game and existing news sitemap use the same authority.
- Exact five-file public brand allowlist only removes `X-Robots-Tag` from favicon/approved brand media. Staff hosts, workspace, API and unknown paths preserve noindex protections.
- `/sitemap.xml` is an index of `/sitemap-pages.xml` and existing per-game article sitemaps for active news. Root-level `/sitemap-pages.xml` avoids parent-directory sitemap scope ambiguity. Core map includes homepage, game directory, public account directory, terms/how-it-works, active published/unarchived/unpaused game pages and active shop/accounts/news landing pages. Product/account detail and boost package URLs remain discoverable via public page links, not enumerated in this first map. No fabricated lastmod/priority/changefreq values.
- Anonymous public catalog pagination is bounded to 100 pages of 50 and one shared eight-second deadline. Invalid/duplicate slugs, loops, failure or capacity overflow returns 503/no-store rather than successful truncation. Disabled/private content is omitted. No inventory, staff or customer data is read for the map.
- `robots.txt` advertises the index and permits crawling so existing private-page noindex remains visible. It is not authorization.
- No layout, business policy, price, schema, runtime-setting or live transactional change. New About content/social profile linkage is deferred until facts/URLs are supplied.

## Reviews and qualification

Independent design and engineering decisions recorded under `docs/redesign/reviews/SEO204_DESIGN.md` and `SEO204_ENGINEERING.md`. Senior design round 2 **PASS** and senior engineering round 5 **PASS**. The engineer verified all 29 final frontend source/asset/test hashes against the passing `frontend6` receipt.

Evidence: `.cache/seo204/` and `/srv/playora-qualification/seo204/`. Initial logo export used SSH alias default root, whose Playwright cache was absent; no export was produced. Retry uses qualification operator's existing runtime. Preserve failed diagnostics; no application test ran locally.

## Release boundary

Normal focused server hook, exact CI, signed images and preflight required. No production activation, Search Console submission, live purchases/invoices/funds/messages or full gate. Google controls display and AI Overview selection; no ranking/inclusion guarantee. After eventual activation, owner can submit sitemap and request homepage indexing in Search Console. Fresh preflight and exact recovery approval required before activation; prior release exceptions consumed.

### Preserved initial failures

- `frontend1`: types rejected unchecked mock-call indexing and an explicit undefined optional nonce. Corrected types without assertion suppression.
- `frontend2`: lint rejected unsafe test JSON/mocks, non-null assertion and implicit number/string conversion.
- `frontend3`: four remaining strict test-string conversion findings. Corrected explicit conversions and URL type narrowing; product behavior unchanged.
- `frontend4`: contract/format/types/lint, 15 component cases, production build and 13 existing server cases passed; built SEO failed because homepage canonical was absent. Installed React Router 8 supplies `loaderData` to metadata functions; four existing handlers still used `data`. Corrected homepage/game/news-index/article metadata and updated tests to the actual framework contract. The previous game/news fallback could incorrectly emit noindex for successful public reads. Built published/error route regressions were added. No failed result has been relabeled passed.

- `frontend5`: static/type/lint, 21 components, build and 13 server cases passed. Built checks verified successful game/news/article metadata, then found (a) a test compared duplicated but semantically identical `no-store` directives literally and (b) shared game error boundaries lacked explicit noindex. Normalized the assertion to the exact directive set `{no-store}` and added noindex/nofollow to game/news error boundaries, without visible UI change.
- `frontend6`: **PASS** — contract, format, types, lint, 11 files / 32 component cases, all three production bundles, 13 existing server cases and all three built SEO HTTP/browser scenario groups. Includes JS-disabled game/news/article metadata, five invalid/missing reader exclusions, anonymous paginated sitemap projection/failure cases, logo signatures/dimensions/GET/HEAD/304, private portal boundaries and homepage metadata/captures. No local application tests, full gate or live transactional tests.
- Visual review used the actual server-rendered homepage and icon specimens from `frontend5`; the subsequent change adds invisible error metadata and corrects a test assertion only. Server `frontend6` recaptures are retained as well.

## Prepared release stage

Production baseline was read from the release registry as signed `50cd50c0fe068882bf66a23b17cf724736cba89e`, `deployed_verified`, schema56. Main advanced by the separate documentation-only `c7cf53b`; no product code drift occurred during focused qualification. The normal signed candidate will retain schema56 and exact runtime configuration. Normal focused hook, exact CI, image scans/signing and preflight results will be bound in `.cache/seo204/source-binding.json`, `signed-release-receipt.json` and `preflight.json` when preparation completes. Those operational receipts, rather than this pre-commit note, determine deployment readiness. No activation authorization is created here.
