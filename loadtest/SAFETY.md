# Execution boundary

This is preparation for a future environment. No load, browser test, application
flow, seed, teardown or service startup was performed during authoring.

## Default denial

`playoragames.com`, every subdomain (including admin/pro), and `195.248.241.192`
are denied for load, setup, mutations and authenticated smoke. IPv4-mapped IPv6
forms are normalized. Extra denied hosts/CIDRs are configurable. Full runs
require private isolated portal and media names, approved private address ranges, a random
marker, actual private CA fingerprint and private stub proofs.

The only production exception is the dated explicit override for bounded,
anonymous GET/HEAD smoke. The launcher and smoke entrypoint each enforce this.
It cannot enable k6 load, a browser business write, seed, checkout or finance.

## Layers

1. **Infrastructure boundary:** separate SUT database/storage, synthetic secrets
   and accounts, fixed provider names mapped to private stubs, Mailpit with no
   relay, and network/firewall egress denial. Prepare OS source-IP aliases and
   certificate trust before running. The evidence file records the operator's
   assertion; it does not replace checking the actual network policy.
2. **Launcher:** validates origins, every A/AAAA response, private CIDRs, deny
   lists, CA hash, identities, marker and workload budgets. It pins sockets,
   strips ambient proxy/k6/debug variables, verifies stub controls, records the
   exact profile and refuses reuse of consumed data.
3. **Transport:** requests keep the original Host/SNI but dial validated pins;
   redirects, insecure TLS and unbounded responses are refused. k6 rechecks mode,
   origins/pins and its setup fingerprint. Mutations require isolated opt-in in
   the shared request layer. Stub controls require a private token and marker.
4. **Browser:** ephemeral contexts, strict TLS, exact origins, permitted methods,
   source-bound role fixtures, blocked service workers/WebSockets, DNS allowlist
   with catch-all refusal and no proxy inheritance. These supplement the actual
   firewall, which also covers browser background traffic and SUT egress.
5. **Data/results:** private, owned, canonical files; no production credentials;
   no request/response-secret logging; finite disjoint pools; required missing
   observations and skipped work cannot pass.

## Effects allowed only in isolation

Synthetic messages and emails remain inside the SUT and Mailpit. Catalog, news,
policy and wanted-account publication occurs only in the isolated namespace and
requires `LT_ALLOW_ISOLATED_PUBLICATION=1`. Checkouts, payment callbacks and
supplier operations use private protocol stubs. The FazerCards simulator accepts synthetic player top-ups. Each paid obligation may send one supplier creation request. Reconciliation, webhook delivery and staff resolution must preserve that limit. The isolated video host serves public playback and session-bound streams without receiving portal cookies. No hosted payment URL is opened
against the public provider. Finance/outgoing and privacy destruction need their
additional explicit synthetic-only flags and eligible fixtures.

The application still verifies signed callbacks by authenticated provider reads;
stubs never grant authority by inserting an application paid row. Staff still
complete real MFA and CSRF validation. Google simulation retains issuer,
audience, nonce, PKCE and exact callback checks. A stale session is renewed through
normal isolated sign-in before a protected action; uncertain writes are never
blindly retried.

## What is not certified by static review

Static checking cannot prove the deployed firewall, TLS trust, database topology,
scanner signatures, provider integration, worker processing, UI rendering,
generator capacity, latency, throughput, retention eligibility or recoverability.
The first isolated smoke and setup qualification must establish those facts.
Production deployment approval is separate from preparing this suite.
