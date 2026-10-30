# MEDIA211 — customer video playback, storage coverage and Cloudflare Free delivery

30 October 2026. Status: **implementation, both independent reviews (engineering round 4, design round 3) and focused server qualification passed; commit, signed release, preflight and activation pending.** This record is updated with actual results only.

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
