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

The application change is **deployed and verified** as signed `344f34a099cfe74af826a61e543df648607291f1` on 1 November 2026 (Tehran time), at unchanged schema58. The owner replied “Deploy it” to the exact decision “Deploy 344f34a custom boost text cleanup with this recovery risk”; that one-release exception is consumed. There is no migration or backend, dependency, deployment-tooling or private-configuration change. Off-host recovery remains absent, application rollback remains unqualified, and recovery may require a forward fix; never migrate down.

Active manifest: `/srv/playora/releases/344f34a/deployment.env`. Next-release baseline: `/srv/playora/releases/344f34a/release-state.json`. Signed `6eb1de9` is retained; no automatic rollback was performed or authorized. The deployment completed with all eight services healthy. Public listings, discovery, policies, private access boundaries and the existing media host passed the retained checks. The operations media pointer names the new manifest.

After deployment, the public browser form verified USD23.75 without a role and USD26.13 with Jungle for Legend V0 → Mythic0/Singapore. With Jungle and one/two selected heroes, estimates were USD38.00/USD35.63 and the generated surcharge explanations were absent. Clean win-rate/delivery labels and the pricing/win-rate FAQ were verified. The old browser connection initially failed with an automation API error; resetting the browser tool restored access. This was not an application failure. No order or invoice was created. Live evidence: `live-deployed-checks.json`, `live-deployed-clean-options.png`, `live-deployed-two-heroes.png` and `live-deployed-faq.txt` under the private task directory.

## Evidence and retained attempts

Private evidence: `.cache/boostpricing214/` and `/srv/playora-qualification/boostpricing214/`. The exported original and prepared catalog, publication screenshot and public price screenshot are retained. `attempt1-too-many-cases.json` and `save-attempt1.txt` preserve an initial 40-case import rejected by the existing 30-case limit before persistence; the owner's original 25 cases were retained in the corrected 30-case publication.

Server check attempt frontend1 was blocked by local network permission before a server change. Frontend2 preserved a new-test TypeScript failure caused by a testing-library option that only Playwright supports; the test was corrected without changing application behavior or weakening a check. Frontend3 passed formatting, full frontend type checking, scoped lint, 44 component cases across four files and six Chromium browser cases. Generated-hint checks cover 390/1280px with empty, single and multiple heroes; existing live-estimate checks cover 320/390/768/1280px, totals, failure states and accessible details. No local application tests or full gate were run. The independent review is recorded in [BOOSTPRICING214_DESIGN.md](redesign/reviews/BOOSTPRICING214_DESIGN.md).

Normal server hook delivery1 passed the unchanged frontend/repository checks: 263 component files / 1,424 cases, contracts, formatting, types, lint, security, builds and budgets. The existing single owner-accepted development advisory remains; no new acceptance or threshold change was introduced. The source-bound commit was adopted and pushed without altering unrelated user work. Private candidate/preflight and activation-helper source reviews passed; all thirteen helper hashes matched before preflight and activation.

GitHub CI `41242431890` attempt1 was blocked before any step by the account payment/spending-limit condition. Original evidence is retained under `release/ci-attempt1/`. After the owner's “try again for github,” attempt2 passed; image workflow `41244041282`, image scans, signatures, signed scanner controls, configuration/dependency/readiness checks and preflight passed. Activation used the exact fresh preflight and recorded verbatim owner reply. The original billing stop, failed import/test attempts and browser-tool interruption are preserved; no failed attempt was relabeled passed. Detailed activation evidence is in `release/activation-evidence/` locally and the private release directory on the server.

The first documentation-only follow-up checkout stopped at Git’s pre-existing shared-object nesting limit before its hook ran. Its evidence remains under `docs1/`; the follow-up uses a shallower source checkout with a hash-verified retained seed bundle. This did not affect the deployed application.
