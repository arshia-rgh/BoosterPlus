# SIMPLE234 required seller video — 11 November 2026

While the corrected SIMPLE234 deployment was being prepared, the owner said:

> The video of Elite and higher skins is also required and not optional at sell your account section, please do this also

The existing instruction “ok continue for deploy” remains active. The earlier signed `3d50684` candidate passed preflight but was never authorized or activated. It is held on the server while this corrected candidate is qualified. INDEXING236 `36d08fa` remains the verified live baseline.

## Resulting behavior

Profile and Video of Elite and higher skins are both visible required uploads. Other images are under Optional screenshots. The introduction names both files. Missing video has its own inline error and focus target; pending checks show progress, and rejected files offer replacement. A draft without a ready current video resumes at Photos & video. The server requires a current, bound, ready seller video before submission or resubmission. Draft saves remain possible. During requested changes, required files can be replaced but not cleared. Existing submitted and accepted records are not reset. Schema remains 60 with no migration.

The correction also fixes a pre-existing seller save race: the new draft address is announced after its initial details save settles. Actual browser-route checks remain intact, draft recovery preserves entered values, and leaving the form cancels follow-up actions. The new regression uses the real API/session bootstrap and BrowserRouter.

## Review and qualification

Two independent reviews passed the seller sequence patch. A built-in-browser before/after check reproduced the old portal-change error (one create, no edit) and verified the corrected save and Photos transition (one create, one edit). The isolated server seller journey also passed desktop and mobile before the additional video requirement.

Required-video backend source review passed. Focused local race tests passed 32 cases; integration compilation and scoped lint passed. The first isolated persisted run passed 21 of 22 scenarios. The remaining case used a stale error contract: invalid draft fields were correctly rejected with field-specific errors. Its three assertions were repaired without changing validation limits or production code. The single-case rerun passed; the recorded result is a reviewed union of the 21 unchanged original passes and that fresh pass, with the original failure retained. Frontend component and type/lint checks passed; the built-in-browser review covers missing, pending, rejected, ready, old-draft and requested-changes states. Enlarged-text review found an upload target clipping issue, corrected in round 2, and a primary-button wrapping issue, corrected in round 3. The independent senior designer gave rendered UI PASS in round 3 after inspecting built-in-browser captures at 320 pixels with doubled text and normal 390/1440-pixel layouts. The accepted historical record was also captured with its missing-video row and accepted status together. This rendered verdict does not qualify the later upload-concurrency correction. No live customer submission, upload, payment or message was made.

An independent concurrency review reproduced a second pre-existing seller issue: profile and video binds can return in reverse order with the same submission revision, allowing an older whole-view response to erase the other ready upload locally. The R7 correction merges acknowledged results by slot, orders same-slot changes, and accepts a later-started read or save as authoritative. Seller-only media controls no longer revive a cleared file from a local fallback. Independent concurrency review passed the original failing proof, 111 focused cases and two extra clear/replacement checks. All eight patch files were hash-verified. The final built-in-browser smoke and senior designer UX continuity review also passed. There is no server media revision: an older or equal-start read conservatively preserves the acknowledgement, and a later refresh becomes authoritative. The original failing proof is retained.

The final isolated frontend journey, normal combined hook, exact-commit hosted CI, image scans/signatures, fresh preflight and final live verification remain required. Do not treat this preparation record as delivery.

## Combined rank fix and preserved source

The owner separately requested fixing slow custom-rank images and deployment, and explicitly authorized release coordination. Qualified RANK237 is included in the corrected candidate: five rank files and two documentation files, with its independent reviews, 29 component cases and 46 browser cases. See [rank image loading](rank-image-loading-2026-11-11.md).

Committed `ae8b01e9` load-test-only work is preserved unchanged. Its 32 paths are outside application image build contexts and are bound separately in release evidence. Unrelated uncommitted engineering-audit work remains excluded.

## Evidence and limits

Private evidence is under `.cache/simple234/deployment-20261111/`: `seller-browser/`, `video-browser-r1/`, `video-required/`, `required-video/backend/`, `rank237-inclusion/`, and the held `kit-1/`. Preserve initial cache/lint failures, the inadequate first synchronous-router control, and the first preflight dispatch connection failure (server inspection confirmed no dispatch before retry). Source snapshots and earlier release evidence remain intact.

No pre-release backup is taken under the owner's standing pause. Scheduled backup settings and operation locks remain required. The latest observed scheduled job failed; the last observed successful backup is 10 November at 20:53 Tehran, with restore untested. Recheck actual recovery and disk state before activation. Application rollback remains unqualified; never migrate down.
