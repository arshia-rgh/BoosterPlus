# BOOSTPRICING214 — custom boost pricing and surcharge copy

## Owner scope and live catalog

The owner requested new MLBB custom-boost rank rates, a surcharge for selecting a role, and removal of text explaining surcharge amounts from the form and FAQ. The owner completed normal admin sign-in and confirmed **10% for any selected role**. No authentication bypass or runtime credential change occurred.

Published MLBB catalog **350** through the normal owner editor on 1 November 2026; resulting draft **351**. The starting saved revision was 348, exported before editing. All unrelated catalog fields, fixed packages, policies and references were preserved. The rates are USD per star:

| Rank | Rate |
| --- | ---: |
| Warrior | 0.10 |
| Elite | 0.20 |
| Master | 0.35 |
| Grandmaster | 0.50 |
| Epic | 0.75 |
| Legend | 0.95 |
| Mythic | 1.50 |
| Mythical Honor | 1.65 |
| Mythical Glory | 2.20 |
| Mythical Immortal | 2.60 |

All 29 rank intervals use their rank's rate multiplied by the existing interval units. The USD10 base minimum, USD10,000 maximum and staff review above 250 stars remain. A selected lane adds one 10% surcharge to the same base used by the existing independent premiums, without compounding. This includes a lane selected automatically by linked hero choices; hero choices that leave the lane unselected do not add the lane premium. Existing hero-count, win-rate, delivery and play-together premiums remain unchanged.

Removed surcharge amounts from win-rate/delivery option labels, surcharge labels, help text, the service description and the pricing FAQ. The actual requested win-rate values (above80% / exactly100%) remain because they describe the service. The FAQ still explains that ranks and preferences affect the estimate and that staff confirm the final quote.

All 30 saved pricing examples passed publication checks: the original 25 recalculated using the new rates, plus one for each selected role. Public browser verification showed Legend V0 → Mythic0, Singapore: **USD23.75** with no role and **USD26.13** with Jungle, confirming the 10% premium and cent rounding. The clean options, description and FAQ were observed publicly. No order, checkout, invoice, funds or message test was performed.

## Application change

The shared dynamic form still generated a hero-count surcharge explanation independently of catalog content. Remove that hint and its now-unused helper; preserve authored field help, linked-choice guidance, validation, selected chips and calculated prices. Component and responsive browser regressions cover the absence of generated surcharge text for empty, single and multiple selections. The historical catalog167 fixture retains its authored catalog text; the new assertions specifically cover the removed generated hint. Live catalog350 supplies the clean authored text.

The application change is **not yet deployed**. Normal server-only focused checks, the unchanged commit hook, signed image qualification and a fresh exact recovery decision are required before activation. Production remains signed `6eb1de97d2bfe8c9a1085b0da3fff00a93d20e94` at schema58. There is no migration or backend, dependency, deployment-tooling or private-configuration change. Off-host recovery remains absent, application rollback remains unqualified, and recovery may require a forward fix; never migrate down.

## Evidence and retained attempts

Private evidence: `.cache/boostpricing214/` and `/srv/playora-qualification/boostpricing214/`. The exported original and prepared catalog, publication screenshot and public price screenshot are retained. `attempt1-too-many-cases.json` and `save-attempt1.txt` preserve an initial 40-case import rejected by the existing 30-case limit before persistence; the owner's original 25 cases were retained in the corrected 30-case publication.

Server check attempt frontend1 was blocked by local network permission before a server change. Frontend2 preserved a new-test TypeScript failure caused by a testing-library option that only Playwright supports; the test was corrected without changing application behavior or weakening a check. Frontend3 passed formatting, full frontend type checking, scoped lint, 44 component cases across four files and six Chromium browser cases. Generated-hint checks cover 390/1280px with empty, single and multiple heroes; existing live-estimate checks cover 320/390/768/1280px, totals, failure states and accessible details. No local application tests or full gate were run. The independent review is recorded in [BOOSTPRICING214_DESIGN.md](redesign/reviews/BOOSTPRICING214_DESIGN.md).
