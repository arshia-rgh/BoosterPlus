# MEDIA202 — senior design gate record

Scope: stepped “Sell your account” dialog with photo/video slots, admin Seller media and Listing media, public account media viewer and Video chip, news video block (decisions in `docs/media202/UX_DESIGN.md`).

| Round | Verdict | Record |
| --- | --- | --- |
| 1 | FAIL — R1-01…R1-16 (2 high); viewer captures BLOCKED (full-page captures) | `docs/media202/DESIGN_REVIEW_ROUND1.md` |
| 2 | FAIL — R2-01…R2-09 (2 high) | `docs/media202/DESIGN_REVIEW_ROUND2.md` |
| 3 | **PASS** — no remaining actionable findings | `docs/media202/DESIGN_REVIEW_ROUND3.md` |

Evidence: server Chromium captures (desktop 320/768/1280, Pixel 7 touch 390) from `frontend3`, `frontend6` and `frontend9` (`.cache/media202/*/captures`). Accepted partials: R1-03 (a reloaded video in the review strip shows the glyph), R1-04 (listing video card below the picture grid, 16:9, max 36 rem). Accepted deviations are listed in round 1.

Limits (not passes): no WebKit/Safari/iOS evidence on the qualification server, so Safari playback, the dialog and MOV behavior are unqualified — owner device testing is recommended after activation; 200% check is text resize, not page zoom; synthetic fixtures only (no real HEVC, real scanner delays or long mobile uploads).
