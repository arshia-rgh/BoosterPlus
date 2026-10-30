# PLAYORA Cloudflare Free preparation

30 October 2026. The owner's latest decision supersedes the ParsPack CDN/custom-nameserver plan (**ParsPack CDN cancelled by the owner**; MEDIA211 continues delivery in [media-delivery-2026-10-30.md](../media-delivery-2026-10-30.md)): keep Cloudflare, use free features, defer paid features and retain private ParsPack Europe media storage. Backup remains paused. No Server.ir action is needed. No ParsPack cancellation or refund was requested or performed.

## Verified state and saved settings

Delegation remains `ajay.ns.cloudflare.com` and `raina.ns.cloudflare.com`. The signed-in dashboard identifies the zone as Free. All 11 existing DNS records remain unchanged: root/admin/pro/mail A records, MX, SPF, DKIM, DMARC, Google verification and two CAA records. All four A records are DNS-only. No new `www`, wildcard, media or custom-nameserver records were added to Cloudflare.

**Update (MEDIA211, 30 October 2026): the proxy is active for `playoragames.com` only**; admin, pro, mail and the new `media` host stay DNS-only. Cache rules, Email Address Obfuscation (now off) and measured edge behaviour are recorded in [media delivery — release and activation](../media-delivery-2026-10-30.md#release-and-activation-30-october-2026). The text below is the earlier preparation record: at that time the proxy was not active and the saved settings were preparation only.

| Setting | Verified result |
| --- | --- |
| SSL mode | Changed from automatic Full to explicit **Full (strict)**; success confirmed |
| Always Use HTTPS | Enabled |
| Minimum TLS | Raised from 1.0 to **1.2** |
| TLS 1.3 | Already enabled; retained |
| Universal SSL | Active for apex and wildcard; backup issued; displayed expiry 2 January 2027 |
| Browser Cache TTL | Changed from four hours to **Respect Existing Headers** |
| Caching level | Standard retained |
| Cache rule | Saved active `PLAYORA - bypass application and media cache`; persisted expression verified below |
| WAF / HTTP DDoS | Dashboard reports always-active baseline rulesets; effective only for traffic routed through Cloudflare |
| Custom WAF / rate limits | 0/5 and 0/1 used; no speculative thresholds or blanket challenges added |
| Bot Fight Mode / Under Attack Mode | Off, retained; machine callbacks must remain usable |
| Always Online / Development Mode | Off, retained; no stale commerce pages or external archive sharing enabled |
| Network | IPv6 and WebSockets enabled; Pseudo IPv4 off; request-body limit 100 MB |

The cache rule has action **Bypass cache** and expression:

```text
not (starts_with(http.request.uri.path, "/assets/") or starts_with(http.request.uri.path, "/admin/assets/") or starts_with(http.request.uri.path, "/booster/assets/"))
```

Only fingerprinted build-asset namespaces retain normal static-cache eligibility; origin headers still apply. The dashboard's condensed summary omits the negation, so the saved editor expression was reopened and verified. API media, accounts, checkout and other application paths bypass caching. Revise this rule only alongside qualified public-image delivery; never replace it with cache-everything.

Direct TLS-validating HEAD reads of root/admin/pro returned HTTP 200 and `Cache-Control: no-store`. Duplicate origin HSTS headers were observed but not changed. No live login, upload, invoice, purchase, message, supplier request or load test ran.

## Free-plan fit

Free is a reasonable initial website baseline: global static CDN, HTTPS, unmetered DDoS protection and the Free Managed Ruleset. This account shows five custom firewall rules and one rate-limit rule. This does not establish launch capacity, complete application security or protection of services reached directly at the origin. [Plans](https://www.cloudflare.com/plans/), [WAF availability](https://developers.cloudflare.com/waf/).

Images Free permits 5,000 unique transformations/month for externally stored images. After the allowance, existing cached transformations continue but new ones fail; Free does not charge overages. PLAYORA already generates responsive renditions. Additional transformations remain optional pending safe source access, removal/invalidation behavior and fallback; never make the private bucket public. [Images pricing](https://developers.cloudflare.com/images/pricing/).

**The ordinary website CDN is not an unrestricted video CDN.** Cloudflare's current terms require an appropriate specific service for video/large-file delivery outside Enterprise. Cache bypass does not remove video from the proxy, and the ordinary Pro CDN alone is not a general solution. Keep playback working, then qualify a separate direct media path before proxy activation. Evaluate Stream or another video-capable service later using actual viewing volume and regions. No paid service was activated. [CDN terms, section 1.2](https://www.cloudflare.com/service-specific-terms-application-services/).

Malicious-upload detection is not included in Free, ordinary Pro or Business. Preserve PLAYORA's upload quarantine, format validation and ClamAV scanner. The dashboard separately offers CSAM hash matching for cached images; it is not antivirus, general moderation or video scanning and was not enabled. [WAF availability](https://developers.cloudflare.com/waf/).

Cloudflare-generated custom error pages are unavailable on Free. Existing application error pages remain available; the prepared PLAYORA templates below are deferred. Polish, advanced WAF/bot controls and paid video products remain deferred until needed. [Custom-error availability](https://developers.cloudflare.com/rules/custom-errors/).

## Before proxy activation

1. **Preserve real client addresses.** Caddy currently forwards its immediate peer address. Behind Cloudflare that becomes an edge IP and can merge unrelated users in rate limits/audit records. Qualify client-IP handling only from trusted Cloudflare network peers; spoofed headers from direct callers must remain ineffective. Preserve the private frontend/backend trust chain. [Request headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/).
2. **Separate video delivery.** Public `/api/v1/videos/{id}` and private seller/staff playback currently share portal hosts. A DNS-only `media.playoragames.com` is a possible path, but is not implemented: the gateway accepts only three portal hosts, CSP allows same-origin media, and URL models expect relative paths. Qualify restricted public GET/HEAD routing, TLS, URL/CSP integration, ranges/conditional requests and published/scanned-state checks. Private playback/downloads need an explicit authenticated design; never expose drafts or issue long-lived bearer links. Cache bypass alone does not separate the network path.
3. **Make public images safely cacheable.** Artwork uses `private, no-cache` and checks current publication. Qualify cache keys, origin headers, authorization separation and unpublish/delete invalidation without stale withdrawn content before edge caching. Private media, quarantine and drafts stay excluded; bundled static assets are separate.
4. **Check compatibility.** Isolated focused server checks must cover auth/MFA/CSRF, callback signatures, 4 MiB video chunks, rate limits, ranges and error behavior without real mail/funds. Review existing Browser Integrity Check, Email Obfuscation, Automatic HTTPS Rewrites and Bot Preference Sync before proxy activation, preserving machine callbacks, CSP and SEO204 robots policy. Keep Bot Fight Mode off because Free skip rules cannot exempt callbacks from it. [Feature interoperability](https://developers.cloudflare.com/waf/feature-interoperability/).
5. **Release, activate and measure.** Application/gateway changes need normal focused qualification, signed release/preflight and a fresh exact recovery decision under repository rules. Then proxy only intended web hosts, keep mail DNS-only, perform bounded read-only checks and measure cache hits, latency, video startup/seeking and errors from actual visitor regions. No load test is authorized here.

Mail shares the origin IP. SMTP must remain DNS-only, so the server IP remains public and direct attacks can bypass web protection. Cloudflare Free web protection does not protect the entire server or SMTP. Keep server/provider network protection and review service separation when needed. [Email guidance](https://developers.cloudflare.com/dns/troubleshooting/email-issues/).

## Superseded ParsPack work and retained templates

Earlier preparation copied the 11 source records to ParsPack and added inactive media/custom-nameserver A records. Custom-nameserver activation returned HTTP 400 twice and remained unconfigured. Registrar glue/delegation was never changed. Do not follow earlier Server.ir child-host instructions; that direction is superseded.

Self-contained [4xx](4xx.html), [5xx](5xx.html) and [maintenance](maintenance.html) templates use the existing PLAYORA logo, green/champagne palette, English copy and no scripts/external assets. Independent senior design review: round 1 failed enlarged-text overflow (CDN-UX-01); round 2 explicitly PASS after spacing/wrapping fixes. Evidence covers desktop/tablet/phone, keyboard focus and controlled 200% root-font enlargement. [Review receipt](../redesign/reviews/CDN210_BRANDING.md).

ParsPack's rich-text editor did not yield a verified persisted full-template preview. The original save lost the session; after sign-in the preview remained default. Later simplified-content attempts were not verified before the owner changed direction. No template is claimed installed on either CDN, and no CAPTCHA template was replaced.

Evidence: ignored `.cache/cdn210/` and `.cache/storage207/parspack-dns208-*`; dashboard proofs include `cloudflare-full-strict.jpg` and `cloudflare-cache-rule.jpg`. Consult the current operations media pointer before any release. This stage changes Cloudflare preparation settings and documentation only, with no application deployment, proxy activation, backup activation or paid purchase.
