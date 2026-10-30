# MEDIA211 — customer video playback, storage coverage and Cloudflare Free delivery

30 October 2026. Status: **delivered.** Signed `7b00cce` is deployed and verified, the DNS-only media host is live and the Cloudflare proxy is active for `playoragames.com` only (see [Release and activation](#release-and-activation-30-october-2026)). The owner's archived video still has to be uploaded again and republished before customer playback of that video can be confirmed. This record is updated with actual results only.

## Owner request and decisions

- Fix customer playback first (upload and in-editor playback worked; customers could not play the published video). Then verify and finish external media storage coverage and prepare/activate Cloudflare Free safely, with independent reviews and focused server-only verification.
- Keep the ParsPack 500 GB Europe private bucket, versioning off. **ParsPack CDN was cancelled by the owner**; Cloudflare Free is the website CDN. No Pro, Stream, Images Paid, R2 or other paid service without separate approval. Independent backup remains paused; retained local files are **not** an independent backup.
- Owner answers during this task (30 October): failing devices were **desktop Firefox and an Android phone (Firefox and Chrome)**. Publication rule: **warn only** — heavy or unreadable-length videos still publish, staff are warned. **Automatic in-browser conversion of staff video uploads in this release** (720p, about 2 Mbit/s, fast start).

## Root cause (evidence, not assumption)

Read-only production facts (signed `4b8e064`, schema 57, `external-s3`; API and worker media settings identical):

- One video exists: news purpose, ready, H.264 High@4.1 + AAC, 1080×1920 portrait, **15,004,206 bytes over 4,439 ms ≈ 27 Mbit/s**, `moov` after `mdat`, with an 817 KB neutralized (zero-filled) metadata box inside `moov`. All 4 clean chunks verified in ParsPack by SHA-256.
- The article was published 11:56:53Z and archived by the owner 11:58:54Z. The FAZER209 deployment was authorized 11:59:25Z (no overlap); image pulls had finished at 11:54:49Z.
- The exact public visibility SQL, evaluated read-only with bound parameters against the retained published revision, matched (only the state clause relaxed, since the article is now archived). Recomputed rate buckets (HMAC with the identity key, counts only): a signed-in customer made **16 public `video-read` requests from 11:57:23Z across two IP buckets (11 + 5)**; staff preview made 12 `media-video-read` requests. Requests passed authentication and rate limiting; the client kept re-requesting.
- The exact clean bytes decode, seek and end in headless Chromium (server) and desktop Safari (this Mac, read-only tier) when served by plain `ServeContent`.
- A new persisted browser harness (real TiDB/SeaweedFS/clamd/mailpit, real backend handlers, the real `server.mjs` proxy, headless Chromium desktop + Pixel 7) passed 6/6: exact ranges across a 4 MiB chunk boundary, HEAD/304/416/If-Range, decoded playback with advancing `currentTime`, pause/resume, seek and `ended` for anonymous and signed-in customers. Safari also played that harness video through the real proxy and backend.
- Throughput: server egress ≈ 180–200 Mbit/s; this client received ≈ 5 Mbit/s from a Cloudflare edge but **≈ 1 Mbit/s (≈ 130 KB/s, 1.3 s TTFB) from the origin**. This client's traffic exited in the US (probably a VPN); customers' real paths may differ.
- Throttled measurement (server, headless Chromium, CDP emulation, 4.4 s clips, `moov` after `mdat`):

| Path | Video | First frame | Finished | Stalls |
| --- | --- | ---: | ---: | ---: |
| 1 Mbit/s, 1.3 s RTT | owner 27 Mbit/s | 8.2 s | 113.9 s | 4 |
| 1 Mbit/s, 1.3 s RTT | 5.5 Mbit/s export | 4.2 s | 26.6 s | 4 |
| 1 Mbit/s, 1.3 s RTT | 2.5 Mbit/s export | 3.3 s | 13.6 s | 3 |
| 5 Mbit/s, 0.2 s RTT | owner 27 Mbit/s | 2.0 s | 22.6 s | 4 |
| 5 Mbit/s, 0.2 s RTT | 5.5 Mbit/s export | 1.1 s | 5.8 s | 2 |
| 5 Mbit/s, 0.2 s RTT | 2.5 Mbit/s export | 0.8 s | 5.0 s | 1 |

**Conclusion:** no access, publication, codec, storage or proxy defect. The published recording is about 27× heavier per second than the customer's path to the origin, so players stall indefinitely; the `moov`-at-end layout adds a large tail fetch first. The owner's "after upload" preview most likely played the local `blob:` copy, which never touches the network. Rejected hypotheses, each tested: deployment overlap, SQL predicate/bound parameters, Go `ReadTimeout` cancelling streams (it does not on this Go version), codec/container damage from neutralization, Chromium/Safari decode.

## Repair

1. **In-browser conversion of staff (listing/news) uploads** (`frontend/app/media/optimize.ts`, wired through `VideoUpload` with an `optimize` option; seller uploads are never converted). Videos above 2.5 Mbit/s or longer than 1920 px are re-encoded with WebCodecs via the pinned **mediabunny 1.61.5** (MPL-2.0, types-only dependencies, released 15 October 2026, lazy-loaded only in staff editors) to at most 1280×720 in display orientation, H.264 ≈ 2 Mbit/s, fast start, metadata tags stripped. AAC audio is copied unchanged; other audio is encoded to AAC only where the browser can (Linux Chromium and Firefox cannot encode AAC, so non-AAC sources keep the original file). Anything unsupported, failed or not smaller keeps the original file. The slot shows “Optimizing for streaming… N%”. Resume records identify the chosen file; a different converted output is treated as a new upload by the existing checksum conflict path.
2. **Staff warnings only** (owner decision): `frontend/app/artwork/staff-video.tsx` shows the measured rate above 5 Mbit/s (“Too heavy to stream … many customers won’t be able to play it…”), an advisory above 2.5 Mbit/s, and a note when a checked video’s length can’t be read. The listing video summary carries `size` (OpenAPI `ListingVideoSummary.size`). Publication is not blocked; regression tests prove heavy and unknown-length videos still publish and play.
3. **Regression coverage**: the persisted browser journey (`frontend/tests/e2e/media-playback.spec.ts`, seeded by `backend/internal/integration/browser_media_test.go`; `media.video` worker now runs in the browser environment) covers ranges/conditional reads through the proxy, decoded playback for anonymous and signed-in customers, and staff upload → in-browser conversion → scan → publish → customer playback with output ≤ 720×1280 and ≤ 2.8 Mbit/s.

The owner's existing archived video must be uploaded again (the new flow converts it automatically).

## Storage coverage verified today

Fresh SELECT-only inventory (TiDB snapshot `470119412570259475`, rolled back) with full readback of every referenced object from ParsPack:

| Kind | Objects | Bytes |
| --- | ---: | ---: |
| Artwork variants (21 ready artworks) | 84 | 9,112,677 |
| Ready private media files | 5 | 6,173,819 |
| Ready video clean chunks (1 news video) | 4 | 15,004,206 |
| **Referenced total** | **93** | **30,290,702** |

- ParsPack lists exactly 93 `media/` objects: none missing, none mismatched (size, SHA-256 and stored content type), none unreferenced. No pending/queued uploads or quarantine objects existed.
- Retained local store: 89 objects / 15,286,496 bytes, all present in ParsPack; nothing was written locally after the STORAGE208 cutover (no stale writer). The 5 deleted media-file rows remain history only; their files were not resurrected.
- Newly created in ParsPack since cutover: the 4 video chunks. No reconciliation copy was needed, so the transfer tool's empty-destination fence was not used or bypassed.
- Bundled website media (~10 MB of reproducible release images in `frontend/public`, largest 454 KB, no videos) stays in the signed images: moving it would add a dependency without benefit; it is made cacheable at the edge instead (below).

## Delivery design (Cloudflare Free)

- **Proxy only `playoragames.com`** (customer). `admin.` and `pro.` stay DNS-only (staff traffic, MFA/upload flows; staff previews stay direct). Mail stays DNS-only; MX/SPF/DKIM/DMARC unchanged. The origin IP stays public because mail shares it; Cloudflare does not protect the whole server.
- **`media.playoragames.com` DNS-only** for video bytes, outside the website CDN (Cloudflare’s current terms require Stream, Images or the Developer Platform to serve video via the CDN). The gateway site and the storefront proxy each allow only GET/HEAD of `/api/v1/videos/{id}` and the new `/api/v1/media/videos/{id}/stream`; cookies are removed both ways; everything else is 404; `noindex`. With a media host configured, the proxied customer host refuses those two paths (M211-E-11). Configuration: manifest `MEDIA_SITE_ADDRESS`, frontend `MEDIA_PUBLIC_ORIGIN` (validated exactly by `deploy/manage.py`; never in the backend file). Unset keeps an inert loopback gateway block.
- **Cookieless customer stream**: inline customer grants also return a `stream` path bound to the session ID by a separate signature purpose (`media-video-stream`), 15-minute expiry, live session/ownership checks and immediate revocation. Downloads and staff grants stay cookie-bound on their portal hosts. Direct delivery restores a reliable path; it is **not** CDN acceleration.
- **Client IPs**: the gateway trusts `CF-Connecting-IP` only from Cloudflare’s published ranges (rechecked 30 October 2026 against `ips-v4`/`ips-v6` and the API) and only on the proxied customer site; DNS-only sites forward their direct peer. `CF-Connecting-IP`/`True-Client-IP` are stripped upstream; Express trusts only the gateway /32.
- **Public images**: public artwork and public listing images send `public, max-age=0, must-revalidate` (200/304 only; errors keep `no-store`) with a strong checksum `ETag`; a weak validator from an edge is accepted; a 304 still rechecks current publication. Staff artwork stays `private, no-cache`. Cloudflare Images transformations are not used: existing responsive renditions suffice and Free stops new transformations at 5,000/month.

### Cloudflare activation runbook (M211-E-09; required before the proxy)

1. Release and activate the signed application with `MEDIA_SITE_ADDRESS` / `MEDIA_PUBLIC_ORIGIN`; add `media` A record **DNS-only** first and verify its certificate and the two routes.
2. Cache rule: keep the bypass for everything except fingerprinted assets, bundled image directories and the public image routes; Edge TTL must **respect origin `Cache-Control`** (no override, no “ignore origin”). Always Online off; no serve-stale. SSL Full (strict) unchanged. Bot Fight Mode off.
3. Proxy only the root A record. Verify through the edge: TLS, `CF-Connecting-IP` reaching rate limits as the real client, payment/supplier callbacks, HTTP-01 reachability (`/.well-known/acme-challenge/` must reach the origin), `robots.txt`.
4. Publish → withdraw checks through the edge for an artwork and a listing image: the next request returns 404 and `cf-cache-status` is never `HIT` for withdrawn content; a `Set-Cookie` or `private` response is never stored. Report whether Cloudflare revalidates or bypasses `max-age=0` as observed.
5. Measure image load and video startup/seek with bounded real-user-style requests (no load tests).

## Reviews

- Senior design ([record](redesign/reviews/MEDIA211_DESIGN.md)): round 1 FAIL (M211-D-01); round 2 FAIL (M211-D-02 frozen size while optimizing, M211-D-03 no optimization announcements); round 3 **PASS**.
- Senior backend/security and media delivery: round 1 FAIL (E-01 unknown length fail-open; E-02 evidence/framing; E-03–E-06 Low); round 2 FAIL (E-07 client-IP trust scope; E-08 error caching; E-09 runbook; E-10 stream for downloads; E-11 fallback through the proxy); round 3 FAIL (conversion: E-12 orphan uploads on reload, E-13 rotation, E-14 HDR, E-15 preview of original; E-16–E-19 Low); round 4 **PASS**, conditional on round 5 (which passed). Accepted Lows, documented and not changed: E-20 converted preview blobs are released on unmount, not on replacement (revoking earlier would break the committed preview); E-21 a second tab on the same article/listing slot can remove the first tab's still-pending converted upload (never bound content); E-22 a lost create response can still orphan one pending upload until expiry (pre-existing); E-23 conversion retries appear as `media_video_discarded` audit entries (not staff deletions).

## Qualification history (server-only, isolated, labeled resources; all removed)

- `browser1` failed before tests: the integration database guard allows only ports 14000/14001 (harness). `browser2` passed 6/6 persisted playback cases. `safari1` held the environment for the Safari probe.
- `backend1` failed lint (revive: undocumented exported method); `backend2` passed static/security/race and 6 persisted scenarios. `frontend1` failed contract (stale generated types); other stages passed. `frontend2` passed.
- `gateway1` passed 9/9 (signed Caddy 2.11.4 gateway image).
- Round 3 (pre warn-only decision) is superseded: one cookieless replay case returned 400 (portal selector rejected first) instead of the expected 403 — both are refusals, test now covers both; deploy unit runner used `python3 -I` (no module path); contract file formatting. Retained as evidence.
- Round 3 (pre warn-only decision) is superseded and retained.
- Round 4: `backend4` PASS (gofmt, vet, golangci-lint, gosec, govulncheck, race on media/news/resale/identity/artwork, 12 persisted scenarios: warn-only publish, summary size, cookieless stream refusals/revocation, seller range streams, artwork and listing-image revalidation, listing/news video publication, PLAYORA readiness/privacy, idempotency/resume); `deploy2` PASS (deploy unit tests incl. media-host validation, config checks, gateway runtime check 12/12 incl. Cloudflare trust scoped to the customer site); `browser4` PASS 8/8 incl. the conversion journey; `frontend4` one component failure (test read a resume record that ready clears; replaced).
- Round 5: `browser5` PASS 8/8 with the iPhone-style rotated fixture and the new frame-fit assertion; `frontend5` one fixture-browser timeout (Vite discovered the lazily imported converter mid-run and reloaded; fixed by pre-bundling it in the fixture servers).
- `frontend6`: the timeout case passed; one viewer scroll-lock case failed once (viewer code unchanged; it passed in rounds 4, 5 and 7 — intermittent).
- Final: `frontend7` PASS (contract, format, types, lint, 48 files / 301 component cases, build, server tests, 190 fixture browser cases); `browser6` PASS 8/8 (persisted ranges/conditional reads, decoded anonymous and signed-in playback with mid/end seek and frame fit, staff upload → in-browser conversion → clamd/worker → publish → customer playback ≤ 720×1280 and < 2.8 Mbit/s).
- Diagnostic probes (not tests): exact production bytes decoded in Chromium and Safari; throttled measurement; conversion of portrait and 90°-rotated inputs both produced upright 720×1280, identity matrix, fast start, ≈2 Mbit/s; the article frame measured 774×1376 inside a 774×435 frame before the CSS fix and 774×435 after.

No full gate, no local application suites (one pure host-validation unit file ran locally once during development; the server reruns it), no load/stress tests, no live purchases, invoices, messages, supplier calls or test publications.

## Release and activation (30 October 2026)

**Release.** Commit `7b00cce` (normal server hook `delivery2`, focused gate; the runner's banner post-check stop is retained), exact CI 41090980478, release/image workflow 41093407276 (all five images rebuilt), signed bundle `089f0275…` verified against the trusted key. Preflight passed at unchanged schema 57 with an empty migration plan, `backend/migration` and `backend/deploy` byte-identical to `4b8e064`, fresh signed scanner controls (clean accepted, control rejected) and gateway build info (go-jose replaced with v4.1.6, as in the active release).

**Release helpers.** An independent release/operations review of the activation and media-host helpers: round 1 FAIL (13 findings, mainly restore paths, authorization binding, locking and detached execution of the media-host step); round 2 FAIL (High: the container secret check matched ordinary values such as `production`, so the step would always roll back; a correct restore was reported failed; signal window); round 3 **PASS** with 5 Lows, four applied before use (single-shot signal handling, frontend secret checks before patching, an extra secret name, guarded restore evidence). The round-1 helper is retained as evidence.

**Decision.** The owner answered “Deploy it” to the exact decision “Deploy 7b00cce video streaming fix and enable Cloudflare with this recovery risk”, covering phase 1 (images), phase 2 (media host) and phase 3 (Cloudflare proxy). The authorization is bound to the helper, runner and preflight hashes. This one-release exception is consumed.

**Phase 1 — application (deployed_verified).** Images only; backend, frontend and migration configuration and installed tooling unchanged. Eight services healthy on the pinned images; public listings unchanged and game discovery served; private admin/customer endpoints refuse anonymous access (401/403), the stream route refuses an unsigned request (403) and an unknown public video returns 404; API and worker carry the same ParsPack settings (`c922654.parspack.net`, bucket `c922654`). Manifest `/srv/playora/releases/7b00cce/deployment.env`.

**Phase 2 — DNS-only media host (media_host_verified).** Cloudflare A record `media` → `195.248.241.192`, DNS only, no AAAA. Under the normal operations lock the installed tooling files `gateway/Caddyfile`, `compose.production.yaml` and `deploy/manage.py` moved from their `4b8e064` bytes to the hook-qualified `7b00cce` bytes (originals and modes kept in `media-host/before/`); full model validation and an isolated `caddy validate` passed; only storefront, admin and gateway were recreated (the other ten services kept the same containers). Verified: media certificate valid to 28 January 2027; the media host refuses its root, other API paths, POST and unknown videos (404) and unsigned streams (403), always without cookies and with `noindex`; the customer page names the media origin and its CSP allows it. **The active manifest is now `/srv/playora/releases/7b00cce/media-host/deployment.env`** (operations media pointer `MEDIA211-media-host`); the next release's baseline is `media-host/release-state.json` (manifest and runtime hashes), not the phase-1 receipt.

**Phase 3 — Cloudflare Free proxy.**

- Proxied: the root A record only (now resolves to Cloudflare, IPv4 and IPv6). `admin`, `pro`, `mail` and `media` stay DNS-only; MX/SPF/DKIM/DMARC/CAA unchanged.
- Cache rule 1 (bypass) now excludes, besides the fingerprinted `/assets/` namespaces, the bundled image directories (`/artwork/`, `/brand/`, `/catalog-assets/`, `/characters/`, `/region-flags/`, `/scenes/`) and the two public image routes. New rule 2 `PLAYORA - public images respect origin`: those two routes are cache-eligible with Edge TTL “use cache-control header if present, bypass cache if not”; browser TTL respects origin.
- **Email Address Obfuscation turned off**: through the proxy it would rewrite the support e-mail links and inject a decoder script that the site CSP blocks. Bot Fight Mode stays off; SSL Full (strict) unchanged.
- **Browser Integrity Check is still on**: turning it off was declined by this session's permission policy. It does not block machine callbacks: unsigned requests without a User-Agent to the NOWPayments, Nexus and FazerCards callback routes reach the application through the edge and are rejected by it (`payment_signature_invalid` / `forbidden` JSON), not by Cloudflare.

**Measured through the edge (bounded GET/HEAD and unsigned callback probes; no load tests).**

- TLS: edge certificate Let's Encrypt (Universal SSL) valid to 2 January 2027; HSTS present (still duplicated by the origin, unchanged).
- Pages and APIs: `cf-cache-status: DYNAMIC`, `Cache-Control: no-store`; `robots.txt` served; checkout, session and account APIs never stored.
- Bundled images: `MISS`, then `REVALIDATED` (the edge stores them and revalidates with the origin on every request because of `max-age=0`).
- Public artwork and listing images: **`BYPASS`** — the storefront proxy sets the anonymous `__Host-bp-customer-browser` cookie on every response, and Cloudflare never stores responses with `Set-Cookie`. Safe (withdrawn images can never be served from the edge), but these images get no edge caching until a follow-up omits that cookie on public image routes. Conditional requests return 304 for strong and weak validators.
- Timing from this client (US exit, Atlanta edge): 358–368 KB images took 2.8–3.5 s through the edge and 2.8–3.1 s direct. **No measurable speed-up for this client**; its own path (~1 Mbit/s) is the bottleneck, which is why the converted ~2 Mbit/s uploads and the direct media host are the actual repair.
- ACME: plain-HTTP challenge paths on the proxied root are redirected to HTTPS by Cloudflare (308) and the HTTPS request reaches the origin; an actual HTTP-01 renewal behind the proxy has not happened yet (first due around December).
- Client IPs: the live adapted gateway configuration applies the 22 published Cloudflare ranges and `CF-Connecting-IP` on every server, matching the isolated runtime test (12/12). The origin keeps no access log for ordinary paths, so a live end-to-end client-IP observation was not made.

**Customer video.** No video is published right now (the owner's article is archived and no listing has a video). The owner should upload the video again in the news editor (it converts automatically to ~720p, ~2 Mbit/s, fast start) and republish; then confirm playback in desktop Firefox and Android Firefox/Chrome. No test content was published.

**Recovery and remaining limits.** Signed `4b8e064` is retained; off-host recovery is absent (backup paused) and application rollback is unqualified — recovery may require a forward fix; never run production migrations down. To undo only the CDN, turn the root record back to DNS only; the media host can stay. Cloudflare protects only the root web host; admin, pro, media and mail reach the origin directly and the origin IP stays public. Deferred, unpurchased: Stream, Images paid, Pro, R2 and any other paid feature. Evidence: `.cache/media211/release/`, `/srv/playora-qualification/media211/release/`, `/srv/playora/releases/7b00cce/` (including `media-host/`).

## Follow-up: edge caching of public API images (30 October 2026)

Owner asked to fix the `BYPASS` result. Cause: the shared identity middleware set the anonymous `bp-customer-browser` cookie (and cleared lapsed session cookies) on every API response, and Cloudflare never stores responses with `Set-Cookie`. Change: `identity.ProtectPublicAsset` (GET/HEAD only, no capability, same per-IP/per-user limits) never mints the browser binding and treats a lapsed session as anonymous without writing `Set-Cookie`; only the public artwork route and the public listing-image route use it. Every other route keeps the browser binding and session clearing. Both handlers are independent of the caller (publication checks only), errors stay `no-store`, and every edge use still revalidates here.

Independent engineering review: round 1 PASS with one Low (lapsed-session clearing cookie on public bytes) and test gaps, both applied; round 2 **PASS**. Focused server checks: `cookie1` passed static/security/race but its persisted stage could not start (another session's test database held port 14001; superseded); `cookie2` reran the corrected source on port 14000. Committed through the normal hook as `7fb61e5` (server run `delivery3`, full focused gate).

**Reload re-checks of built-in images (owner Firefox report).** On every reload Firefox re-requested the homepage hero, logo and service scenes (served from `public/` with `max-age=0, must-revalidate`) and recorded the cancelled checks as `NS_BINDING_ABORTED`; images still displayed. Headless Firefox 155 (desktop/phone, reloads, scrolling, section switching) showed no aborted image requests and normal 304 revalidation, so the DevTools entries are reload-time checks of already-held images. Change: the hero (also the shared ambient background), the dark logo, the five homepage service scenes and the four MLBB service scenes are imported as byte-identical copies, which Vite content-hashes into `/assets/…` (served `public, max-age=31536000, immutable`, already cache-eligible at Cloudflare); the logo is inlined. Public originals stay at their URLs for catalog data and existing links; `build-image-copies.test.ts` keeps copies identical; a missing copy falls back to the public file.

Independent frontend review: round 1 FAIL (two lint blockers; test strength), round 2 **PASS**. Server checks: `frontend8` and `frontend9` failed (expected lint, a dev-server module request aborted by an over-broad test route, harness configuration) and are retained; `frontend10` passed contract, format, types, lint, components, build, built-server tests (immutable hashed copies, rewritten root CSS) and budgets (shared CSS 4,085/4,096 gzip bytes — little headroom left). Fixture browser specs: service-scenes 14/14 and immersive-cards 52; every remaining browser failure reproduces identically on the unchanged parent (needs the persisted environment). Persisted harness `browser8`: 46/50; the 4 failures (homepage no-JS failed-artwork timeout and the 1 MiB homepage transfer budget, desktop and phone) reproduce on the unchanged parent `browser-base1` (1,557,384 vs 1,558,908 bytes on desktop), so the homepage was already over its lab transfer budget — a separate follow-up.

**Follow-up release (31 October 2026).** Signed `2f35e40` (both fixes; cookie fix `7fb61e5` and immutable built-in images `2f35e40`, each through the normal hook) — exact CI 41130323565, image workflow 41131706395, fresh signed scanner controls, gateway go-jose replacement v4.1.6. Release-helper review: round 1 FAIL (12 findings, including an activation-time dependency assertion that would have refused after approval), round 2 **PASS**. Preflight attempt 1 stopped (retained): Cloudflare's Browser Integrity Check answers **403 to Python's default `Python-urllib` user agent**, so every Python smoke check fails at the edge; release checks now pin the proxied name to the origin inside the helper process (TLS still verifies the hostname) and the preflight separately confirms the edge with a browser agent. Attempt 2 passed. The owner answered “Deploy it” to the exact decision “Deploy 2f35e40 image caching fixes with this recovery risk”; this one-release exception is consumed.

**Activation stop and recovery (about two minutes of downtime).** The normal release procedure deployed the images and every smoke/redirect check passed, but the carried-over probe list still expected 401/403 for the customer-host stream path; since phase 2 that path is 404 by design (bytes only on the media host). The runtime safety rule stopped the applications. Diagnosis showed a probe-expectation error, not an application defect; the same approved, completed release (`2f35e40`, unchanged manifest and images) was started again under the normal operations lock, all eight services became healthy on the pinned images and the origin smoke passed. The interrupted verification was completed with the corrected expectation (private endpoints 401/403, stream path 404, unknown public video 404), listings preserved, discovery and webmail served, media-host configuration intact; the media pointer and `release-state.json` (`deployed_verified`, baseline for the next release) now name `2f35e40`. The safety-stop state is retained as `release-state-safety-stop.json`.

**Measured after activation (bounded GET/HEAD).**

- Built-in hero and scenes: `/assets/…-<hash>` with `public, max-age=31536000, immutable`; Cloudflare `MISS` then `HIT`. The logo is inlined (no request).
- Uploaded artwork and listing images: no `Set-Cookie`; Cloudflare `MISS` then `REVALIDATED` (stored at the edge, publication rechecked on every use) instead of `BYPASS`.
- Firefox 155 against the live site, desktop and phone: on reload the hero, scenes and logo make **no network request**; no failed or aborted requests. Only the small public favicon PNG still revalidates.

**Remaining.** Cloudflare Web Analytics (RUM) is injecting its beacon into every page since the proxy went on; it cannot report (CSP `connect-src 'self'`) and is not in the privacy policy — owner decision pending (recommended off). The homepage lab transfer budget (1 MiB) was already exceeded before this change (about 1.56 MB desktop) and needs its own follow-up. Shared CSS had 11 gzip bytes of headroom; the owner raised the shared-CSS budget from 4 KiB to 6 KiB on 31 October 2026 (render-blocking cost about 2 KB once per first visit). The loading symbol and sign-in artwork still come from revalidated public files.
