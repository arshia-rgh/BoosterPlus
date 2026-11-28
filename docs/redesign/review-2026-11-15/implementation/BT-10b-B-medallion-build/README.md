# Medallion review build (BT-10b, OA-2) · Implementer B

20 November 2026. This is the storefront built with `VITE_REVIEW_MEDALLIONS=1` from the same source as build 11. It is for the owner's side-by-side only.

## Output and server

**Output:** `frontend/build-review-medallions/`.
- `build/storefront`: the flagged storefront, which is what the server serves;
- `build/admin` and `build/booster`: built with the flag only for the boundary check;
- `server.mjs` and `portal-hosts.mjs`: copies.

The folder is **not** in `.gitignore`. It is local output: do not commit it.

**Serve:**
```
cd frontend/build-review-medallions && PROXY_SHARED_KEY=<the review fixture's key> NODE_ENV=production API_ORIGIN=http://127.0.0.1:8100 FRONTEND_APP=storefront PORT=5305 node server.mjs
```
`server.mjs` reads `./build/…` from its working directory and resolves `express` from `frontend/node_modules`.

## How it was built (no source or config change)

`react-router.config.ts` fixes the output at `build/<app>`, so the build ran in a scratch copy of the frontend source:
- copied: `app`, `admin-app`, `booster-app`, `contracts`, `public`, `preview-public`, `scripts` and the configs, with `node_modules` symlinked;
- the staged `app/` tree hash equals `frontend/app`'s;
- the output was then copied into `frontend/build-review-medallions/`.

Storefront steps, as `build:storefront` with the flag:
- `react-router build`, which applied the shader prune ("kept 67 shader chunks, emptied 74");
- `copy-preview-assets`;
- `budget:home`, `budget:experience` and `budget:scenes`;
- all exit 0.

**Earlier failed attempts, kept** (`exits.txt`): the first admin and booster builds failed because `admin-app`/`booster-app` weren't staged. The second admin build failed because `contracts/` wasn't staged.

## Checks

- **Normal `frontend/build`:** unchanged. 2,490 files, with `build-before.sha` identical to `build-after.sha`.
- **Flag-mode `--boundary`:** `VITE_REVIEW_MEDALLIONS=1 node scripts/check-scene-budget.mjs --boundary --build=build-review-medallions/build` → exit 0.
  - "Shared runtime: three + medallion (gzip): 129101/150000 bytes";
  - "Three.js (gzip, R-018): 128124/130000 bytes";
  - "admin bundle: no scene code", "booster bundle: no scene code".
- **Smoke test:** on scratch port 5409 against 8175, then stopped. `/games/mobile-legends/boosting/custom` returns 200 with `medallion-slot-…js` in the page, and `/assets/medallion-r0Z-RiM3.js` returns 200.

## Rebuild 2 (H-BT10b-2: darker medallion plate)

**Same procedure.** The staged source was re-synced; its `app/` tree hash equals `frontend/app`'s.

**Source changed since the first medallion build:** only A's `app/catalog/medallion-scene.ts`.

**Steps:** storefront, admin and booster builds, copy-preview-assets and the home, experience and scenes budgets all exit 0. The prune again kept 67 shader chunks and emptied 74.

**The folder:** `build-review-medallions/build/{storefront,admin,booster}` were replaced. The medallion chunk is now `medallion-B5qTSQ4l.js` (was `medallion-r0Z-RiM3.js`). **A server already running from this folder must be restarted.**

**Checks:**
- **Normal `frontend/build`:** unchanged. 2,490 files, identical to the build-11 handover list.
- **Flag-mode `--boundary`:** exit 0.
  - "Three.js (gzip, R-018): 128167/130000 bytes" (+43 B; A estimated +24);
  - "Shared runtime: three + medallion (gzip): 129144/150000 bytes" (+43 B);
  - admin and booster have no scene code.

Logs: `rebuild-2/`.
