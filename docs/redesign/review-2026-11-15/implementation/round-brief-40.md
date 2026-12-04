# Round 40 brief · build 43

28 November 2026. A very short round. Build 43 is build 42 plus one fix, AL1 (the #wanted-accounts arrival), made once in the shared `ui/route-focus.tsx`. Record: `R28-B-build43.md`, and `R28-B/e2e/changes.md` under "Round 39: AL1".

## Build

The review servers were restarted on build 43 and verified.

| Server | Manifest | Root CSS |
|---|---|---|
| 5301 storefront (8100), 5304 moments (8101) | `manifest-f48641f4` | `root-Bf1fyo_a` (unchanged) |
| 5302 admin | `manifest-133662d7` | `root-D3nbonhS` (unchanged) |
| 5303 booster | `manifest-c7d54f86` | `root-C7oQplLL` (unchanged) |

## Part 1 · Re-checks

1. **AL1 (art director, design-pro, design-taste, impeccable, ui-ux-pro-max, unslop).**
   - Opening `/games/mobile-legends/accounts#wanted-accounts` cold, or arriving by a real click from the hub, ends with the wanted-accounts section in view below the header and game bar, and focus on the section.
   - Check at 1440, 1024 and 390, with CLS ≤ 0.1.
   - In this review setup the admin "View on site" link 404s on the admin host, because no portal origin is configured. Open the storefront URL directly.
2. **#purchase-review unchanged.** The build-42 behaviour holds:
   - boost orders land on `/progress`, shop and account orders on `/delivery`;
   - the panel is in view, with focus on "Your purchase review";
   - CLS 0;
   - exactly one scroll.
3. **Route focus elsewhere.** Normal navigations still focus the page h1, and a fragment whose target never appears falls back to the h1.

## Part 2 · Smoke

Short:
- money unchanged and champagne;
- jade 0;
- AF2 and the moments unchanged;
- D7 passes;
- section sweep clean;
- CLS 0 on the changed routes;
- no weights above 600.

Also look at these two, which failed once on build 42's mobile server run and are being triaged:
- the custom boost's "Your goal" region on phones;
- the admin shop order's "Action" select at 768.

Report anything you see.

## Known, don't fail

Everything recorded in rounds 28–39. The shop and account review links name `/progress` and redirect to `/delivery` in 30–50 ms. That's accepted, because the review API doesn't know the order kind.

## Where to write

Write `<your folder>/review-round-40.md`, ending AGREE or OBJECT, then message the coordinator. Read-only, and no GPU.
