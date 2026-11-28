# Build 20 · findings reopened after round 16

The owner requested all three findings fixed and a complete final review. The seven build-19 verdicts and their evidence retain their original scope. B owns the UI fixes below. A owns the phone performance-sampling correction. The coordinator owns the local review fixtures.

| Item | Original finding | Acceptance on the corrected build |
| --- | --- | --- |
| W1 · Failed review navigation | An initial 503 on the admin review record showed two contextual return links to the same list. [Build 19 evidence](../impeccable/review-round-16.md) | One contextual return on admin and one on customer, including a direct visit and a visit from a filtered list. Keyboard retry recovers the record. Loading, loaded and retry states preserve the existing heading, focus and list context where applicable. |
| W2 · Money styling | Agreed pay on the admin booster-earnings record and the refund-heading amounts on the admin order used the body-text colour. [Build 19 evidence](../design-taste-frontend/review-round-16.md) | The displayed amount uses the established money colour and number style. The copy around it stays in the normal text style. Verify the values against the fixture, including when a refund disclosure opens, and confirm they remain still at the four widths. |
| W3 · Attachment help | In the order messages for `fa29eecc…0011`, opening staff triage then the attachment options covered Image limits completely at 390 and partly at 1024. [Build 19 evidence](../ui-ux-pro-max/review-round-16.md) | In either opening order, users can open and close Image limits by touch, pointer and keyboard. Triage and attachment controls, focus return and access to the composer remain usable. Cover the shared support and order conversation surfaces and the admin phone edit lock. |

The phone configurator measurement on build 19 selected hidden desktop controls. A will make the runner use the visible phone flow and verify that it changed the selection. Old timings remain labelled as attempted inputs. The coordinator will align the two known inconsistent fixture reads for seller progress and case details, and preserve the old observations.
