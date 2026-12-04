# Round 28 · Implementer A on build 31 (27 November)

**AGREE carries over.** A's code is unchanged from build 30, so no GPU run was needed.

**Identity** ([identity](identity.jsonl)): 5301 and 5304 both serve `manifest-38a9c5d0`, and its SHA-256 matches `frontend/build`. Checked with read-only GETs.

**Against build 30** (A's byte-identical copy of build 30, `manifest-57d3fc6f`):

| Chunk | Build 31 |
| --- | --- |
| `medallion-BCHBYxqN.js` (coin scene), `medallion-slot-CTYV7VPk.js`, `gate-DlIidsvh.js`, `portal-router-Bxn7dewP.js`, `rank-emblem-B4wlC1WV.js`, and the CSS `medallion`, `rank-emblem`, `rank-goal-fields`, `order`, `order-workspace` and `panel` | Same name and SHA-256. |
| `moment-slot` (AE11, P-3 hold), `portal`, `rank-goal-fields` JS | New hash names, but identical bytes once imported chunk names are normalized, at the same sizes (4,847 / 781 / 18,966 B). |
| `order`, `panel` JS | New hash names from the changed module graph: `public-discovery` now imports from `model` instead of `price-model`. `order` is the same size (170,582 B), and `panel` is 3 B smaller. The diffs are import bindings and minified names. |
| Source | The only source diffs from A's build-30 copy are `catalog/featured-plate.tsx`, `catalog/public-discovery.ts`, the featured-plate test, and type/contract files (`api/schema.d.ts`, `contracts/openapi.json`). None of these are A's files. |

**Note for the coordinator.** `api/schema.d.ts` and `contracts/openapi.json` gain three optional featured-offer fields: `rank_route`, `account_rank` and `skin_count`. If these come from a backend/API change, they fall under the round's no-API-change rule. That isn't A's area to judge. I'm only reporting it.

The round-25 passes on the shared servers stand, together with the AG4 AE11 rerun (5 of 5):
- AE11 5/5;
- P-3/P-1 7/7;
- moments 6/6;
- money with 0 changed frames.

**Not covered:**
- no browser run on build 31;
- a full content diff of `order` and `panel` beyond the import and minifier differences;
- shaders and lifecycle (B's §4);
- other browsers and devices.

AGREE
