# Build 19 and 20 public phone payloads

Across all five cold phone samples the initial and full-scroll transfer totals rose by 8 bytes. All five warm comparisons had a zero-byte delta. In each of the ten comparisons, the deferred, interaction and scroll windows recorded the same request names, sizes and multiplicities. The original records keep an aggregate for initial transfer. [Window comparison](windows.json)

The route manifest’s Brotli representation grew from 6,042 to 6,050 bytes, precisely matching the cold delta. Gzip grew from 7,706 to 7,707 bytes. Both manifests decode to 138,072 bytes. Only references to renamed assets and the manifest version changed. Twelve of 66 manifest route records changed, all for private order, review, submission, support or booster routes. The Brotli comparison explains the size difference numerically. The original initial-transfer measurement does not identify the encoding of each response. [Actual HTTP representations and hashes](http-manifests.json) · [Build-wide changes](client-changes.json)

| Public page | Assets reachable through static imports and SSR references | Including possible literal dynamic imports |
| --- | ---: | ---: |
| Home | 85 | 103 |
| Mobile Legends | 138 | 147 |
| Boosting | 138 | 147 |
| Custom boosting | 143 | 152 |
| Terms | 63 | 85 |

Each count matched across builds. All 318 local identity-encoded HTTP responses for the 159 unique dependencies per build matched their respective files. Only the manifest differed across the two public dependency sets. Page scripts, shared JavaScript, stylesheets, fonts and referenced imagery had identical decoded SHA-256 values. Responsive candidates and literal dynamic imports describe possible requests. The browser's retained request windows establish which deferred resources it actually fetched. [Dependency lists and document fingerprints](route-closures.json) · [HTTP bytes and SHA-256](http-assets.json)

Both storefront client outputs contain 1,014 decoded files and 255 assets under the assets directory. Twenty assets changed filename. Two have identical contents, fourteen differ only in known asset references or manifest version, and four carry changed code or styles. The latter are staff chat grid rules (+384 decoded bytes), agreed-pay formatting (+94), the review retry layout (−42) and refund heading formatting (+112). None belonged to these five public route closures. [File-by-file classification](client-changes.json)

SSR HTML matched after normalizing CSP nonces, local origins and manifest names. Hub and boosting-list HTML each also required normalizing a single epoch timestamp. Both figures endpoints returned identical bytes. The anonymous session read returned 262 bytes in each case and only the CSRF token differed. [Runtime values](dynamic.json) · [Fixture lengths and hashes](http-fixture.json)

The public executable and rendering dependencies supply no payload-based explanation for the reported load and interaction timing regressions. These comparisons describe the responses and dependencies, not browser scheduling or the statistical significance of the timing samples.

## Reproduction

From the repository root, with preserved build 19 on port 5421 and official build 20 on port 5401, run the following. The original comparison attempt stopped on an embedded CSS data URL. The completed comparison excludes embedded URLs from HTTP reads.

```sh
D=docs/redesign/review-2026-11-15/implementation/R17-B/followups/perf/payload
python3 "$D/compare.py"
python3 "$D/dynamic.py"
python3 "$D/windows.py"
```
