# Round 17 implementation evidence

## Build 19 baseline

The local storefront, admin and booster on 5301–5303 served the same manifests as the preceding sign-off. B copied all three builds, their server entry points and the local server launcher to a private temporary directory before compiling a candidate. [Served manifests](R17-B/checks/baseline/shared-build19-identity.jsonl) · [Snapshot hashes](R17-B/checks/baseline/snapshot19-server-sha256.txt)

B measured seven signed-in record views at 390 × 844, 768 × 1024, 1024 × 768 and 1440 × 900 (desktop DPR 2). Each route and width used three fresh Chromium contexts. The 84 normal cold loads all reached the expected record and measured zero CLS. An additional 24 visits to admin and customer reviews returned a controlled 503 on the first detail read, then recovered through the real fixture on retry. Their largest initial CLS was 0.00288. The affected-route sampler records document and resource transfer, LCP, layout shift, Chromium task time and qualifying click durations. [Normal loads](R17-B/checks/baseline/auth-perf-19.jsonl) · [503 and retry](R17-B/checks/baseline/auth-retry-19.jsonl) · [Sampler](R17-B/scripts/auth-perf.mjs)

After the coordinator refreshed the case and seller fixtures, B repeated all 108 baseline samples on the retained build 19 applications, served at 5401–5403. These measurements supply the like-for-like comparison with build 20. Both samplers exited 0. [Verified build](R17-B/checks/baseline/refreshed-fixture-build19-identity.jsonl) · [Normal loads](R17-B/checks/baseline/refreshed-normal-19.jsonl) · [503 and retry](R17-B/checks/baseline/refreshed-retry-19.jsonl)

## Source and private candidate

The first W1 test reproduced the two admin links and loss of record-heading focus. The first W2 probe made incorrect assumptions about fixture state and transfer type. Its corrected baseline still reproduced the body-colour amounts. Four focused assertions failed on the old money markup. W3's first stylesheet experiment still blocked part of the desktop support target. Another probe expected End to change a native select consistently. Each failed attempt has a separate log and the corrected checks report the actual fixture values and user inputs. [W1 history](R17-B/checks/review/results.md) · [W2 history](R17-B/checks/money/checks.md) · [W3 history](R17-B/checks/conversation/evidence.md)

The private candidate ran the three production bundles on 5411–5413. Sixteen W1 navigation journeys and eight delayed reads passed. All 33 W2 samples passed, with 16 frames per sample. W3 passed 28 staff and 24 customer or booster journeys in the actual served CSS. The official build produced the same client-manifest and SSR-entry hashes for each portal. [Private build](R17-B/checks/scratch/identity.jsonl) · [Official build](R17-B/checks/build20/build-identity.jsonl)
