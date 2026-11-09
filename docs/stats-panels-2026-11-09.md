# Homepage and game stats panels — 9 November 2026 (STATS233)

## Owner request

"The stats details are very bad now, that regions count is bad, the count of service types is very bad also, maybe just +X offers plus 24/7(i am not sure)
also dont forget each game page stats also"

The owner asked that a senior UI/UX designer and a senior product manager decide, review in round trips until all pass, then deploy.

## Decision

Both panels show only two facts a buyer cares about and that we can prove:

- **Offers to explore**: the existing published-offer milestone (for example "100+"), shown only from 10 upward, so a panel never reads "1+" or "5+".
- **24/7 Support**: shown only when the published terms state round-the-clock support (`support_24_7`). It is never hard-coded.

What was removed and what stayed:

- **Removed everywhere:** shop region counts and examples, service-type counts, "Around the platform", the "The catalog" chip, all captions and the date lines.
- **Game strip:** loses its "Game snapshot" kicker.
- **Homepage:** keeps the "Across PLAYORA" kicker, the "PLAYORA in numbers." heading, the owner-chosen Moonlit rain Illidan artwork (now one band), "Explore games →", and the policy-gated customer activity row.

Edge cases:

- **Fewer than 10 offers, but 24/7 is published:** the homepage shows "Explore the catalog" in place of the offers figure, beside 24/7.
- **No figure qualifies:** the game strip is not rendered at all. The homepage section is not rendered either, unless published customer activity exists.
- **Loading, unavailable, and stale with Refresh:** unchanged copy. Refresh now sits inside the card. The phone card and the game strip keep their ready height while loading.

The server now computes `support_24_7` for game responses too, from the same published terms. No schema change, no migration, and the offer-floor calculation is unchanged. No per-service counts and no count of games: five of the six published games are coming soon.

The designer and the product manager disagreed on two points. The product manager accepted both resolutions:

- **Date line:** the product manager asked for "As of 9 Nov 2026"; it is dropped.
- **Captions:** the product manager asked for short captions under the figures; there are none.

The stale state already withdraws old figures, and the owner keeps asking for less text.

## Reviews

- **Product manager:** round 1 FAIL on 2 of 10 items: the backend test did not check that a game reads no 24/7 before publication, and an empty homepage panel was still shown. Round 2 PASS on all 10, on condition that the persisted figures tests pass on the server.
- **Designer:** round 1 FAIL on 3 of 11 items:
  - px font sizes did not grow with 200% text;
  - Refresh sat outside the card;
  - loading heights differed from ready.

  Round 2 PASS on all 11. The designer agreed to omit the empty homepage section. The designer's optional note, right-aligning the game strip's loading message on desktop, is applied.

Captures are in `.cache/stats233/`: `before/`, `r1`, `r1b` and `r2`. They come from the local build with read-only live public data, with only the figures responses replaced by fixtures.

## Checks

The component tests in `frontend/app/catalog/catalog-snapshot.test.tsx` cover:

- no region or service text;
- offer floors 1, 5 and 10;
- support true and false;
- the omitted game strip;
- the omitted homepage panel, which is kept when activity is published.

All 239 catalog component tests pass. The persisted test `backend/internal/integration/platform_figures_test.go` checks a game with no 24/7 before the terms are published and with 24/7 after. Server results are recorded below.
