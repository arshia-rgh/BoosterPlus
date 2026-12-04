# Medallion side-by-side (BT-10b, for the owner)

Flat ladder (normal build, 5301) next to the medallion ladder (review build `VITE_REVIEW_MEDALLIONS=1`, 5305), on the same climb.

- **Page:** `/games/mobile-legends/boosting/custom`, Goal step, Epic V → Legend V (the home hero's preset), set by clicking Epic under "Now", then "Goal", then Legend.
- **Fixture:** 8100 for both servers.
- **Captured:** 20 November 2026, headless Chromium on the GPU at 1440 × 900, DPR 2, reduced motion off. Renderer `ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Pro)`, page visible, 61–62 frames a second.
- **Settle time:** 1.2 s after both endpoints reported `data-medallion="ready"`, so the 360 ms turn had finished.
- **Errors:** no console errors or page errors in any run.
- **Script:** `capture.mjs`. Results per run: `capture.json`.

| File | What |
| --- | --- |
| `flat.png` | 5301, whole viewport: the flat 2D emblems |
| `medallion-room.png` | 5305, room look (RoomEnvironment, the default) |
| `medallion-direct.png` | 5305, direct look (ambient plus one key light) |
| `*-ladder.png` | the same three, cropped to the ladder |

The flat ladder is the same for both looks, so one flat capture pairs with each medallion capture.

On 5305 both endpoints drew, and their 2D emblems were hidden under the canvas:
- Epic: 72 px box, 144 px canvas;
- Legend: 80 px box, 160 px canvas.

All other stops stay 2D in both builds.

## How to switch looks in the browser

Open the review build (5305) on your own hostname, open the browser console, and run one of these. Then reload.

```js
localStorage.setItem("playora.review.medallion-light", "room");   // default look
localStorage.setItem("playora.review.medallion-light", "direct"); // key-light look
localStorage.setItem("playora.review.medallions", "off");         // flat emblems in the same build
localStorage.removeItem("playora.review.medallions");             // medallions back on
```

Medallions also stay off, and the flat emblems show, in four cases:
- below the Full tier;
- under the device's reduced-motion setting;
- with "Reduce motion" in Preferences;
- with the toggle off.

To see the turn, change the current or goal rank. Each endpoint turns once, for 360 ms or less.

## What A sees at both endpoints

- **Emblem:** at rest the emblem looks the same as the flat one. The face is unlit and has no tone mapping.
- **The coin body is the clearest change.**
  - The sprite's transparent corners show the coin's metal plate.
  - Each endpoint therefore reads as a disc behind the emblem: near white in the room look, mid grey in the direct look.
  - These are the only light, filled shapes on the ladder. They make the two endpoints much heavier than the other eight stops.
  - The jade ring on the goal and the neutral ring on the current stop still read. Inside the ring, though, the emblem now sits on a pale ground instead of the panel.
- **What the steel colour (`#c9d3cd`) comes from:** the prototype's neutral rim choice. It is not champagne (money only) or jade (actions only).
- **A possible change, not made:** a darker plate, close to the panel, would keep the ladder's weight. That is a design call for the reviewers or the owner, and needs a source change and a rebuild.
- **Lighting:** the room look gives a brighter rim highlight; the direct look is flatter and greyer. At 72–80 px, neither shows much relief.
