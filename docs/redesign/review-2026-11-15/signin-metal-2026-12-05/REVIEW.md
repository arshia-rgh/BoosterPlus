# Sign-in logo, the steel plate: design review

Reviewer: the design agent that wrote `PROPOSAL.md`. Criteria: `PROPOSAL.md`
§12 and the owner's brief.

## Round 1 (5 December 2026)

**Verdict: CHANGES REQUIRED.** Two changes, both small. The build follows the
proposal faithfully; the first change is a flaw in my own values that only
showed with a real pointer, the second a flaw in my own guard.

Reviewed: the uncommitted working tree on
`feature/premium-metallic-playora-logo`, in the running storefront at
`http://127.0.0.1:5231/login`, Chromium, device pixel ratio 2, at 1440 × 900,
1280 × 800, 1024 × 768 and 1000 × 760. Source read: `sign-in-light.ts`, the
layout effect in `sign-in-layout.tsx`, the forced-colours and size rules in
`sign-in-gate.css`, the server HTML of the stage.

### Required changes

1. **The light washes the mint out.** With the pointer on the P mark, the mark
   turns almost white (`r1-actual-hover-P-close.jpg`,
   `r1-actual-rtl-hover-P.jpg`). The two-tone identity is lost exactly where
   the user is looking. Two causes: the mint reflection band's two brightest
   stops are nearly white, and the body light adds too much untinted white
   under the lamp. Change these values in the `brandLogo` markup
   (`sign-in-layout.tsx`); nothing else changes:

   | Where | Attribute | Now | Change to |
   |---|---|---|---|
   | `#brand-env-mint`, stop at offset `.345` | `stopColor` | `#ecfff5` | `#cff4e0` |
   | `#brand-env-mint`, stop at offset `.43` | `stopColor` | `#f4fff9` | `#d9f8e7` |
   | `feDiffuseLighting` (`result="diff"`) | `diffuseConstant` | `1` | `1.15` |
   | `feSpecularLighting` (`result="spec"`) | `specularConstant` | `.95` | `.8` |
   | `feSpecularLighting` (`result="spec"`) | `specularExponent` | `48` | `60` |
   | `feComposite` (`result="lit"`) | `k1`, `k2` | `.5`, `.55` | `.56`, `.36` |

   Tested live on the running page by setting these attributes
   (`r1-proposed-hover-P-close.jpg`, `r1-proposed-hover-Y-close.jpg`,
   `r1-proposed-rest-close.jpg`, `r1-proposed-1440-rest.jpg`): under the
   pointer the P mark stays a light mint with its grain visible, the highlight
   on the steel is a tighter streak instead of a whitened letter, and the rest
   pose is unchanged to the eye. `PROPOSAL.md` §2.1 and §6.1 and
   `prototype.html` now carry these values.

2. **The slow-device guard can switch tracking off on a throttled page.** In
   `step()` a frame counts as slow when the gap is over 40 ms. A page that is
   hidden or throttled (a background webview, an occluded window) delivers
   frames a second or more apart; 20 of those while the light is still
   settling set `off = true`, and tracking stays dead for the rest of the page
   view. I saw gaps of 1 to 6 s when the Browser pane went to the background.
   Count a frame as slow only when the page is visible and the gap is between
   40 ms and 250 ms; any other frame resets the count:

   ```ts
   const gap = time - last;
   if (last) slow = gap > 40 && gap < 250 && !document.hidden ? slow + 1 : 0;
   ```

   `PROPOSAL.md` §6.3 is amended to match. Add one unit test if `step` is
   reachable from a test; otherwise leave it.

### Accepted deviation

The tilt written as `svg.style.transform` through the CSSOM and cleared at
rest, instead of a CSS rule on custom properties: **accepted**. Same angles
and perspective, and a resting logo with `transform: none` is better than a
permanent 3D layer. Observed: empty at rest, `perspective(1100px) rotateX(…)
rotateY(…)` while tracking, cleared again on convergence.

### Answers to the owner's questions

- **Does it look like premium polished steel?** Yes at rest and in close view:
  brushed faces with visible grain, a polished chamfer that is bright on the
  light's side and cool on the far side, a dark side wall
  (`r1-actual-rest-close.jpg`). In the page at 1440 it reads as a metal plate,
  not a grey gradient, because the chamfers and the hard horizon line carry
  it (`r1-actual-1440-rest.jpg`).
- **Are the reflections convincing?** The chamfers are: with the light above,
  the top edges are bright; below, the bottom edges flash white
  (`r1-actual-light-above-close.jpg`, `r1-actual-light-below-close.jpg`). The
  face highlight was too broad and too white; change 1 fixes that.
- **Does the white light react naturally to the cursor?** The motion does:
  the light reaches 76% of a jump in 200 ms and settles in about 500 ms; the
  tilt trails it. The look under the cursor needs change 1.
- **Comparable to PinkCard in smoothness?** In Chromium, yes: 602 frames
  sampled across a jump, a hold and a return had a median of 8.3 ms and a
  maximum of 10.4 ms (120 Hz held, no long frame).
- **Integrated into the page?** Yes. Flat ground, seam untouched, no glow, no
  halo, nothing outside the silhouette but the side wall. The card half never
  moves it.
- **Polished at different sizes?** 1440, 1280 and 1024 are good; no
  horizontal overflow at any of them. Below 64rem the stage is gone and the
  card shows its own small mark, as before.

### Per criterion

| # | Criterion | Result |
|---|---|---|
| 1 | Rest pose character | Pass |
| 2 | Mint and steel distinct, no gold, violet or jade | **Fail under the pointer** (change 1); pass at rest |
| 3 | Silhouette equals `playora-dark.svg`; not mirrored in RTL | Paths match the proposal and an e2e case covers the overlay (not run by me). Not mirrored with `dir="rtl"`: pass |
| 4 | No glow, bloom or halo; ground and seam unchanged | Pass |
| 5 | Edges crisp at DPR 2 and 1, three engines | Pass in Chromium at DPR 2. Others not checked |
| 6 | A highlight of one to two letters travels with the pointer | Travels, pass. Too broad and too white on the faces: fixed by change 1 |
| 7 | Chamfers on the pointer's side are the bright ones; no flip through the centre | Pass (rim strength 0.25 near the centre, 1.00 outside) |
| 8 | Tilt at most 5° / 3.5°; never leaves its half | Pass (4.64° / 3.2° at the far corner; the box moved 5 px) |
| 9 | Damped, not glued, not laggy | Pass by sampled values; not watched as playback |
| 10 | Eases back with no snap, then nothing runs | Pass. The eye sees rest at about 1.2 s; the loop ends at about 2.3 s; then no transform and 0 animations. The criterion's "under about 1.5 s" is the visible return |
| 11 | The card half never moves the logo | Pass |
| 12 | Assembly plus one light pass, no flash, no replay | Pass: the first sample after `play` is (640, 20); 4 path animations while playing, 0 when still; settled 1.75 s after `play` |
| 13 | Reduced motion still and lit; forced colours flat | Account Reduce motion: pass (light stays at 190, −40, no transform, filter still applied). OS reduced motion and forced colours: rules and e2e cases present, not run by me |
| 14 | Without JavaScript the lit logo appears at 4 s | Server HTML carries the rest pose, the filter and `data-brand="wait"`: pass by inspection |
| 15 | Below 64rem and at 200% text: single card | 1000 px: pass. 200% text: e2e case present, not run by me |
| 16 | Touch: tap aims, holds 1.2 s, returns; vertical scroll works | `touch-action: pan-y` computed: pass. A synthetic touch `pointerdown` aimed the light. The 1.2 s hold is in the code but its timing was not observable (the pane had gone to the background) |
| 17 | `aria-hidden`, nothing focusable, no text; three portals alike | Storefront: pass. Admin and pro not opened |
| 18 | No inline style in server HTML, no new request or dependency, boundary check | Server HTML: 0 `style` attributes in the stage, 0 `<style>` in the document, one `svg`: pass. Boundary check and CSP header not run by me |
| 19 | Holds frame rate; existing tests pass | Frame rate: pass (see above). Tests not run by me |

### Not checked in this round

- Safari / WebKit and Firefox, and device pixel ratio 1.
- The admin and pro portals.
- Arabic through the app (the fixture served English for `?lang=ar`); the
  right-to-left check was made by setting `dir="rtl"` on the page.
- OS reduced motion, forced colours, 200% text, a real touch device.
- A window wider than 1440 (the logo's 560 px maximum).
- The unit, e2e and boundary checks; I did not run them.
- The motion as seen by an eye: every timing here is from sampled values.

### Captures

`r1-actual-*`: the build as delivered. `r1-proposed-*`: the same page with
the values of change 1 set live. "close" views are the page scaled 2.6× in the
browser, so one CSS pixel is about 1.4 capture pixels.

## Round 2 (5 December 2026)

**Verdict: CHANGES REQUIRED.** One change, three numbers. Both round 1
changes are applied correctly and are signed off. The new item comes from the
critical second look that was asked for: the tilt is too small to see.

Reviewed: the same server and working tree, Chromium, device pixel ratio 2,
at 1440 × 900 and 1024 × 768.

### Round 1 changes: confirmed

1. **Values.** Read from the live DOM: mint stops `#cff4e0` and `#d9f8e7`,
   `diffuseConstant="1.15"`, `specularConstant=".8"`,
   `specularExponent="60"`, `k1=".56"`, `k2=".36"`.
   - Pointer on the P mark: a light mint with the grain visible, no longer
     white (`r2-hover-P-close.jpg`, `r2-1024-hover-P.png`).
   - Pointer on the O ring: the ring is the lightest it gets and still reads
     as mint next to the neutral Y and R (`r2-hover-O-close.jpg`,
     `r2-1024-hover-O.png`).
   - Pointer on the steel letters: a streaked highlight on about two letters
     with the grain kept (`r2-hover-R-close.jpg`).
   - Rest pose: unchanged in character at 1440 and 1024 (`r2-1440-rest.jpg`,
     `r2-rest-close.jpg`, `r2-1024-rest.jpg`). At 3.6×, about two capture
     pixels per CSS pixel, the chamfer, the grain and the side wall are crisp
     and read as machined metal (`r2-rest-P-3.6x.jpg`).
2. **Guard.** The pane spent this whole round throttled to about one frame a
   second while reporting itself visible, which is the case the guard got
   wrong. After more than 60 such frames in a row a real hover still moved
   the light to the P mark (x 190 → 39.6, tilt −2.89°) and leaving returned
   it. Tracking did not switch itself off.

### Required change

1. **Make the tilt visible.** With the pointer on the logo itself the plate
   turns at most about 3°, which changes its ends by about 1%: nobody will
   see it. The owner asked for "subtle perspective", and the plate reading as
   an object that turns toward the hand is half of what separates this from a
   lit flat image. In `paint()` in `frontend/app/identity/sign-in-light.ts`:

   | Value | Now | Change to |
   |---|---|---|
   | `perspective` | `1100px` | `1000px` |
   | `rotateX` factor | `now.ty * -3.5` | `now.ty * -5` |
   | `rotateY` factor | `now.tx * 5` | `now.tx * 8` |

   Nothing else changes: same smoothing, same reflection shift, same side
   wall, still cleared at rest. Tested live at 1440 by setting the transform
   on the page (`r2-proposed-tilt-8-5-upper-left.jpg`,
   `r2-proposed-tilt-8-5-lower-right.jpg`; compare
   `r1-actual-1440-corner-tilt.jpg`): at the stage's corners the plate
   visibly turns toward the pointer, the wordmark stays fully legible, and
   the logo's box moves about 10 px, far from the seam (right edge 627 of
   720). With the pointer on the logo the turn is about 5°. `PROPOSAL.md`
   §4.2, §6.2 and criterion 8 now say 8° / 5° under 1000 px; if `DESIGN.md`
   or a test names 5° / 3.5° / 1100 px, change it to match.

### Looked at again and left alone

- **Side wall.** A lighter, deeper wall (`#2b3a36`, 3 units) was tried live
  against the current `#1c2624`, 2.4 units. No visible gain; keep the current
  values.
- **Highlight size and strength, grain, chamfer width, timings.** No change.
  The highlight is one to two letters wide, the grain is visible at 1:1, the
  chamfer is about 2 CSS px at 1440 and 1.5 at 1024, and the sampled timings
  from round 1 stand.

### Per criterion, after round 2

| # | Result |
|---|---|
| 1, 4, 7, 9, 10, 11 | Pass (round 1, unchanged) |
| 2 | Pass: mint stays mint under the pointer |
| 3 | Pass: verified by tests (silhouette overlay at 460 px; Arabic not mirrored) |
| 5 | Chromium DPR 2: pass. Safari, Firefox, DPR 1: unchecked by anyone |
| 6 | Pass |
| 8 | Open until the tilt change; the criterion is now 8° / 5° |
| 12 | Pass (round 1 samples; verified by tests for no replay) |
| 13 | Pass: account setting seen in round 1; OS reduced motion and forced colours verified by tests |
| 14 | Pass: server HTML inspected; the 4 s reveal verified by tests |
| 15 | Pass: 1000 px seen; 200% text and zoom verified by tests |
| 16 | `touch-action` and a synthetic touch seen; a real touch device unchecked by anyone |
| 17 | Pass: verified by tests on all three portals |
| 18 | Pass: server HTML inspected; boundary check verified by the build |
| 19 | Pass: frame rate measured in round 1; test suites verified by the coordinator's runs before the value changes, to be rerun on the final values |

### Not checked in this round

- The pane was throttled to about one frame a second for the whole round, so
  nothing about motion was re-observed. Pointer poses were set by script with
  the module's own formulas, except the one real hover in the guard check.
- Safari / WebKit, Firefox, device pixel ratio 1, a real touch device, and
  the motion watched by a human eye: still unchecked by anyone.
- The 8° / 5° tilt in motion, and at 1024 (by proportion the box moves about
  5 px there).

### For round 3

Apply the tilt change and rerun the e2e suite on the final values. I will
confirm the tilt at 1440 and 1024 and, if it renders as in the proposed
captures, approve.

## Round 3 (5 December 2026)

**Verdict: APPROVED.**

The round 2 tilt change is in the running app exactly as specified, it
renders as in the round 2 proposed captures, and nothing else is required.

### Tilt: confirmed

Source, `frontend/app/identity/sign-in-light.ts` line 111:
`perspective(1000px) rotateX(now.ty * -5) rotateY(now.tx * 8)`, cleared to
an empty string at rest.

Real hovers in the running app (http://127.0.0.1:5231/login, reloaded,
Chromium DPR 2), read after the light converged:

| Width | Pointer | Transform written | Logo box, left to right | Stage |
|---|---|---|---|---|
| 1440 | stage upper-left corner | rotateX 4.77°, rotateY −7.73° | 110.3 to 626.7 | 0 to 720 |
| 1440 | stage lower-right corner | rotateX −4.81°, rotateY 7.69° | 92.3 to 608.8 | 0 to 720 |
| 1440 | on the P mark | rotateX 0.09°, rotateY −4.90° | 106.8 to 623.6 | 0 to 720 |
| 1024 | stage upper-left corner | rotateX 4.82°, rotateY −7.73° | 76.7 to 443.3 | 0 to 512 |
| 1024 | stage lower-right corner | rotateX −4.88°, rotateY 7.79° | 67.6 to 434.2 | 0 to 512 |
| 1024 | on the last A | rotateX −0.01°, rotateY 5.03° | 68.9 to 436.2 | 0 to 512 |

- Never more than 8° / 5° (criterion 8).
- The logo stays inside its half: at least 93 px from the seam at 1440 and
  68 px at 1024, and at least 67 px from the left edge.
- No page overflow in any pose: `scrollWidth` equals the viewport width and
  `scrollHeight` the viewport height at both sizes.
- Legible in every pose; the wordmark reads as one plate turned a few
  degrees toward the pointer, with the mint kept on the P mark and the O.
- The turn is now visible at arm's length, which it was not at 4° / 3°.

### Rest pose: untouched

After reload, and again after the pointer left the stage at both sizes: key
light at 190 / −40, rim 1.00, transform empty, logo box 100.3 to 618.7 at
1440 and 71.2 to 439.8 at 1024, the same as rounds 1 and 2. `r3-1440-rest.jpg`
matches `r2-` rest captures.

### Criterion 5: the coordinator's captures

- `impl-webkit-dpr2-rest.png`, `-on-p.png`, `-on-y-below.png` (Playwright
  WebKit, DPR 2): chamfers and edges are crisp, the grain is fine and even,
  the mint holds under the pointer on the P mark and the O, and the light
  sits where the pointer is. Same look as Chromium DPR 2. Pass.
- `impl-chromium-dpr1-*.png` (DPR 1): edges are a little softer, as expected
  at half the pixels, with no stair-stepping, no banding and no halo. The
  chamfer still reads. Pass.

These were taken before the tilt change. The tilt is a transform on the
finished image and does not change the filter, so they stand.

### Per criterion, final

| # | Result |
|---|---|
| 1, 2, 4, 6, 7, 9, 10, 11 | Pass |
| 3 | Pass: verified by tests |
| 5 | Pass in Chromium DPR 2 (seen), WebKit DPR 2 and Chromium DPR 1 (coordinator's captures). Firefox unchecked |
| 8 | Pass: 8° / 5° at 1000 px, confirmed live at 1440 and 1024 |
| 12, 13, 14, 15, 17, 18 | Pass (rounds 1 and 2; tests rerun by the coordinator on the final values) |
| 16 | `touch-action` and a synthetic touch seen; a real touch device unchecked |
| 19 | Pass: Chromium frame rate measured in round 1; WebKit sweep median 24 ms per frame by the coordinator; suites green on the final values |

### What remains unchecked

1. Firefox: could not be launched by anyone. SVG lighting filters are
   standard there, but the look and the frame rate are unseen.
2. A real touch device (finger drag, the 1200 ms hold, scrolling past the
   stage).
3. The motion watched by a human eye at full frame rate with the final
   tilt. The pane was throttled to about one frame a second again this
   round, so I confirmed end poses and the return to rest, not the feel of
   the 8° turn in motion. Round 1's timings were measured before the tilt
   grew; the smoothing constants are unchanged.
4. Real Safari on a Mac and on an iPhone (Playwright WebKit is close, not
   the same), and a low-end laptop for the slow-device guard.
5. The tilt at 1280 and at widths between 1024 and 1440: by proportion it
   sits between the two measured cases.

If the owner finds the turn too strong or too weak in motion, change only
the two factors (8 and 5) and keep 1000 px; 6 / 4 is the next step down.

### Captures

`r3-1440-rest.jpg`, `r3-1440-hover-upper-left.jpg` (taken mid-way, at 7.2°),
`r3-1440-hover-upper-left-crop.png`, `r3-1440-hover-lower-right-crop.png`,
`r3-1440-hover-on-P-2.6x.jpg`, `r3-1024-hover-upper-left.jpg`,
`r3-1024-hover-lower-right.jpg`, `r3-1024-hover-on-A-crop.png`.
