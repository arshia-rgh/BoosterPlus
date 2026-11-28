# Local e2e after-run (44 backend-free specs, working tree, 27 November)

| | passed | failed | timed out | skipped | total |
|---|---|---|---|---|---|
| Before (baseline local) | 775 | 366 | 138 | 161 | 1,440 |
| After | 1,234 | 54 | 1 | 161 | 1,450 |

The total grew by 10 because the retargeted specs (and A's rank-goal and mlbb-catalog work, which this run included) now enumerate a few more width cases. Raw data: `after.json`, `after.log`, `after-summary.txt`.

## The 55 remaining failures
- **Approved defects (D1–D9):** 46.
  - selling-flow: D2 ×18 and D9 ×2.
  - supplier-price-sync: D2 ×6 and D7 ×1.
  - account-ownership: D2 ×5 and D7 ×1.
  - news-editor-validation: D2/D3 ×4.
  - wallet222: D6 ×4.
  - readability: D8 ×2.
  - wallet221: D5 ×2.
  - layout: D1 ×1.
- **A's specs, in progress:** 6. mlbb-catalog ×3 and rank-goal ×3.
- **Load flakes:** 3. immersive-cards mobile "hub header … 1920" (timeout) and "missing account artwork … 200 percent" (element detached), and live-estimate mobile "live price … 320" (focus). All three passed when their specs were rerun alone (46 of 46 mobile).
- **workspace-dialog D4 (mobile Back loses the draft)** didn't fail in this run. It failed 3 of 3 earlier, so it's intermittent under emulation, and it stays on the defect list.
