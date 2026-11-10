# INDEXING236 initial product rendering review — 11 November 2026

Scope: existing public shop and account product views now receive anonymous server-loaded seeds instead of initially showing only a loading view. No style, purchase-rule or interaction redesign is included. Clean source is based on `e294052e`, following live `e47118f`.

Independent senior UI/UX reviewer: `/root/indexing236_design`. Round 1: **PASS — no remaining actionable findings in this scope**.

The reviewer inspected the isolated diff and all four no-JavaScript captures at 390 and 1440 CSS pixels (`.cache/indexing236/continuation/captures/{shop,account}-{390,1440}.png`). Product names, descriptions, account prices, details and terms are coherent; narrow layouts stack without visible clipping or overlap. Existing artwork/gallery fallbacks remain clear.

Scope limits: screenshots and source only; no persistent preview, hydration, keyboard, signed-in, purchase, WebKit, real device or human acceptance review. Shop quote calculation still displays “Updating price…” without JavaScript; this is the existing client-dependent purchase layer. This pass covers initial public content, not no-JavaScript checkout support. Focused resource and purchase component tests separately cover existing seed/refetch behavior.

The independent engineering reviewer `/root/indexing236_review` returned round 1 FAIL on unavailable-shop status precedence and round 2 PASS after its correction and added regressions. See `docs/indexing-fixes-2026-11-11.md` for HTTP/browser evidence and release limits.
