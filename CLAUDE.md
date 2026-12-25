# PLAYORA working rules

This file is the standing rulebook for every agent in this repository.

[AGENTS.md](AGENTS.md) is the dated record of the owner's decisions and of every
release. It is not loaded automatically. Read its entries for the area you are
about to change, and its newest entries before any release. If a dated owner
decision there is newer than a rule here and conflicts with it, the newer
decision wins; correct this file in the same card.

**PLAYORA is design first (owner, 22 and 24 December 2026).** The Claude Design
artifacts (2.4) are the latest design, and the product and the design must match
(exceptions in 2.4). A card that wants to change the design asks the owner
first; then the design is updated, the owner approves the drawing, and the code
is built last (1.6).

## 1. Delivery workflow (owner, 6 December 2026)

One task is one card, one branch and one pull request. Nothing reaches `main`
any other way. This replaces the earlier "work directly on `main`" rule.

### 1.1 Cards

- The board is the GitHub project **PLAYORA**:
  <https://github.com/users/arshia-rgh/projects/5>. A card is an issue in
  `arshia-rgh/BoosterPlus` that is on the board.
- Every change to a tracked file needs a card first. If the owner asks for work
  in chat and no card exists, create the card, then start. Questions and
  read-only investigation need no card.
- Create a card, then give it a status:

  ```bash
  gh issue create --title "<short title>" --body-file <file> --project PLAYORA
  scripts/card-status.sh <issue-number> "Backlog"
  ```

  Add `--label design-change` for a design card (see 1.5) and `--label bug` for
  a defect.
- You may create a card yourself for a bug, a problem or anything you find that
  is a separate task. Put it in **Backlog**, tell the owner in your reply, and do
  not start it until the owner asks. Fix it inside the current card only when the
  current card cannot pass without it.
- Never put secrets, credentials or customer data in a card, a comment or a
  pull request.

### 1.2 What a card contains

Write the body so that an agent with no other context can do the task:

```markdown
## Problem
What is wrong or missing, where it shows (page, route, file), and how to see it.

## Why
Why it matters, and the owner's words if the owner asked for it.

## Scope
What will change. What is out of scope.

## Design change
Yes or No. If Yes, the card also carries the `design-change` label.

## Design first (owner rule)
PLAYORA is design first, also when the answer above is No. If the work adds or
changes anything a person sees or does, a new feature included, and the design
does not show it, stop that part and ask the owner, unless the owner already
decided it. The design keeper then draws it or rejects it, and a new or changed
design is not built until the owner approves the drawing. The full rule and its
exceptions are in `CLAUDE.md` 1.6 on `origin/main`.

## Done when
- [ ] One checkbox for each result that can be checked

## Workflow
- [ ] Branch from current `main`, in its own worktree
- [ ] Owner asked (unless already decided), then design updated and confirmed by the design keeper (only if the design lacked it or differs)
- [ ] Strings localized in all seven catalogs (if wording changed)
- [ ] Engineer review PASS
- [ ] Designer reviews PASS (design change only)
- [ ] Owner approved the preview (design change only)
- [ ] Commit gate passed, pushed, PR opened
- [ ] CI green on the branch head, merges into `main` without conflicts
- [ ] Owner said merge; merged
- [ ] Released on the owner's instruction; release record merged
```

Every card keeps its "Design first" section. Tick a box only when it is true
(`gh issue edit <n> --body-file <file>`). Remove a workflow line that does not
apply and say why in a comment. The card is done when every box is ticked; close
it then.

### 1.3 Statuses

Move the card with `scripts/card-status.sh <issue-number> "<Status>"` each time
its state changes.

| Status | Meaning |
| --- | --- |
| Backlog | Recorded. The owner has not asked for it yet. |
| Ready | The owner asked for it. Not started. |
| In progress | The branch exists and work is under way. |
| In review | Engineer and designer agent review rounds. |
| Owner preview | Design change: the local preview is up, waiting for the owner. |
| Awaiting merge | PR open, reviews passed, CI green. Waiting for the owner to say merge. |
| Merged | On `main`. Not released yet. |
| Released | Live, and the release record is merged. |

### 1.4 Branches

- One branch per card, from current `origin/main`:
  `feat/<n>-<slug>`, `fix/<n>-<slug>`, `design/<n>-<slug>` or `chore/<n>-<slug>`,
  where `<n>` is the card number. `record/<NAME>` is only for release records
  (1.10).
- Work in a worktree:
  `git worktree add --no-track -b <branch> .cache/<slug> origin/main`, and push
  with `git push -u origin <branch>`.
  Other sessions share the main checkout: never switch its branch and never
  touch its uncommitted or untracked files. Clone `frontend/node_modules` and
  `.tools` into the worktree with `cp -cR` (a symlink breaks Vite and
  `check_repository.py`).
- Never commit on `main` and never push to `main`. The tracked hooks refuse
  both; run `make hooks` once in every clone. Never use `--no-verify`. A
  checkout or worktree that started before 6 December 2026 has the old hooks
  until it merges `origin/main`.
- Never force-push. Bring a branch up to date with `git merge origin/main`.

### 1.5 Reviews

This is the owner's standing instruction to spawn review agents. Every card
gets as many review rounds as it needs.

- **Engineer review, every card.** One software engineer agent using the
  `code-review` skill reviews the card's whole diff against the card. Add a
  second agent with the `security-review` skill when the card touches sign-in,
  sessions, money, uploads, secrets, permissions or deployment.
- **Designer reviews, design-change cards.** A card is a design change when it
  changes anything a person sees or does: UI, layout, styling, motion, copy
  presentation or interaction. Use at least two designer agents, **one skill
  per agent**: `ui-ux-pro-max` and `design-taste-frontend`. Add `impeccable`,
  `unslop` or `design-pro` (again one agent each) for a new page, a redesign or
  motion. Designers review the rendered page in a browser, at 390 and 1440 px,
  and in Arabic when layout changed. They also check it against `DESIGN.md`
  and the page's canvas boards (2.4).
- A round ends in an explicit **PASS** or **FAIL** from each reviewer. Fix every
  finding, then send the fix back to the same reviewer. Repeat until every
  reviewer passes. A missing review is not a pass.
- Record each round as a comment on the card: reviewer, round number, verdict
  and findings. Keep failed rounds; never relabel one as passed.
- A change made after a PASS goes back to the reviewers it affects.

### 1.6 Design-change cards: design first, then owner preview before commit

**The design comes first (owner, 22 December 2026).** The two Claude Design
artifacts (2.4) are always kept up to date.

- If a card needs something the design does not have, or a decision makes the
  product differ from the design, the design is updated first and the code is
  built after. This covers a new feature that a person sees or uses, a page, a
  state, a width, a component or a token. No request is needed for a difference
  `DESIGN.md` already names (§15.16, §15.17), or for a fix that keeps the old
  look of a page not yet rebuilt to the canvas: follow `DESIGN.md`. A card that
  rebuilds the page follows this rule.
- **Ask the owner before any new or changed design (owner, 24 December 2026).**
  Stop that part of the card, record the request below as a comment on the card,
  and ask the owner, directly or through the coordinator (the session that hands
  out the owner's cards), which feature or design change they want. Never choose
  it yourself, and never send the design keeper a request the owner has not
  answered.
- **The owner then tells the design keeper what to draw**, or tells you or the
  coordinator to pass their words on. Record the owner's answer on the card, in
  their words, before the design keeper starts. Only the **design keeper**
  session changes the artifacts. It loads the design skills named in 1.5. If
  none is running, the coordinator starts one; if there is no coordinator, ask
  the owner. The design keeper answers on the card with the new artifact version
  and, for a new or changed design, the owner's words of approval.
- **The design keeper approves or rejects a request for a new or changed design
  (owner, 24 December 2026).** The agent that works on the card never approves
  its own design. A rejection is a comment on the card with the reason and, where
  there is one, a better way. Do not build a rejected request: tell the owner the
  reason, directly or through the coordinator, and wait. The owner decides; if
  the owner still wants it, the design keeper draws it. The rest of the card may
  continue. A decision the owner already made, or a difference an audit invariant
  or a rule in this file requires, is not rejected: the design keeper draws it
  and tells the owner about any concern.
- A request says: the card number; the page and its canvas board, or the
  component; what is missing or different, at which widths and in which states;
  why (the owner's words, the audit invariant or the technical limit); how the
  product looks now (a route or a screenshot); and what else of the card can go
  on meanwhile. Never put secrets, customer data or real prices in it.
- **The drawing also needs the owner's approval before it is built.** The
  design keeper draws it, gets the designer reviews (1.5) and sends the owner
  the board link and a screenshot through the coordinator. The drawing is marked
  **Proposed** until the owner approves it, and comes out if the owner refuses.
  Never build a Proposed drawing. The rest of the card may continue.
- **Recording a decision the owner already made needs no new question and no
  second approval.** The same goes for a difference an audit invariant or a rule
  in this file requires. Record it on the card and send it, with its source, to
  the design keeper through the coordinator, or directly if you know its id;
  build as soon as the design keeper confirms that the design is updated. A
  change the owner asks for during the preview below is such a decision. An
  answer to the question above is not: the drawing made from it still needs the
  owner's approval.
- **The design keeper may start some cards without asking** (owner, 22 December
  2026; an exception to 1.1): a card that only brings the canvas, the design
  system and `DESIGN.md` up to date with merged pages and decisions already
  made. A new or changed design, and every merge, still goes to the owner.

For a design-change card, after the reviews pass and **before any commit or
push**:

1. Start a local server from the card's worktree (a `.claude/launch.json`
   configuration, or the same command on a free port) and leave it running.
2. Give the owner the `http://127.0.0.1:<port>/...` links to the changed pages,
   say what to look at, and attach screenshots.
3. Set the card to **Owner preview** and wait.
4. Commit and push only after the owner approves. If the owner asks for
   changes, have the design updated first where they differ from it (above),
   then make them, repeat the affected reviews and show the preview again.

### 1.7 Commit, push, pull request

- Stage by explicit path. Review the staged diff, keep secrets and generated
  runtime data out, and run `git diff --check`.
- `git commit` runs the tracked hook, which runs `scripts/commit_gate.py` on the
  staged paths. The gate is a fast subset, not the suite (owner, 24 December
  2026, card #1036; 2.1 says what it runs). CI runs the full checks on the
  pushed commit and stays required for merge (1.8), so a commit that passed the
  gate can still fail CI. Set `TMPDIR` to a real `/private/...` path on macOS.
- Push the branch and open a pull request whose body starts with `Card: #<n>`
  and says what changed, what was checked and what was not.
- Commit messages and PR titles say what changed in plain words.

### 1.8 CI

- CI (`.github/workflows/ci.yml`) runs on every push to a branch and on every
  push to `main`. It does not run on `record/**`. A newer push to `main`
  cancels the run still in progress there, so a burst of merges leaves one
  finished run, on the last commit.
- A run skips work that already passed. The `main` run is skipped when a
  passed run already exists for the same file tree (a `--merge` of a branch
  that contained `main` has the branch head's tree). The `backend` and
  `frontend` areas skip their checks only when the marker check in `ci.yml`
  (card #429) confirms that the same area inputs already passed under its
  conditions. The frontend area runs as two parallel jobs, `frontend-tests`
  and `frontend-static`, each with its own marker (card #1033). A green run
  may include such skips.
- A PR may be merged when CI is green on its own head commit and it merges
  into `main` without conflicts (owner, 7 December 2026). It does not have to
  contain current `origin/main`, and it is not synced or rerun before merge.
- The release gate: the release build refuses to build unless a passed CI run
  exists for a commit with the same file tree as the `main` commit. CI on
  `main` normally provides it. If no usable run exists (for example its run
  was cancelled by a later push, or the last run was cancelled and no later
  push came), push that `main` commit to a
  `verify/<short-sha>` branch, let CI run there, and build again.
- **Accepted risk (owner, 7 December 2026).** Two PRs that merge cleanly can
  still break each other, and `main` can be red between merges. This is caught
  by CI on `main` before release, not before merge. A red `main` blocks every
  release until it is fixed forward through a new card. After each merge, the
  merging agent checks the next finished `main` run
  (`gh run list --repo arshia-rgh/BoosterPlus --workflow ci.yml --branch main --limit 1`);
  if it is red, it creates a `bug` card and tells the owner. If that run was
  cancelled by a later merge, the agent who made the later merge checks the
  run on it instead.
- A failed CI run is kept as evidence. Fix the cause; a rerun is acceptable
  only for a failure shown to be unrelated to the change.
- **GitHub Actions billing or budget (owner, 6 December 2026).** If a CI run
  or any other Actions run cannot start or fails because of billing, a spending
  limit or the Actions budget, stop that card. Tell the owner what you saw (run
  link and message) and wait until the owner says it is fixed. Do not work
  around it, rerun it repeatedly, change workflows, merge without green CI, or
  create a card for it.

### 1.9 Merge and release

- **Ask before every merge.** When reviews pass and CI is green, set the card to
  **Awaiting merge** and ask the owner, naming the PR. Merge only after the
  owner says so for that PR. Just before merging, check that CI is green on the
  PR's head and merge only that head; `gh pr merge` refuses a PR with
  conflicts:

  ```bash
  sha=$(gh pr view <number> --repo arshia-rgh/BoosterPlus --json headRefOid -q .headRefOid) && \
    gh pr checks <number> --repo arshia-rgh/BoosterPlus && \
    gh pr merge <number> --repo arshia-rgh/BoosterPlus --merge --delete-branch \
      --match-head-commit "$sha"
  ```

  `--repo` is required: without it `gh` tries to switch the local branch, which
  fails in a worktree after the merge has already happened. Then set the card
  to **Merged** and remove the worktree. The only exception to asking is a
  release record (1.10).
- Several green PRs may be merged one after another, each on the owner's word.
  A PR that no longer merges cleanly merges `origin/main`, resolves the
  conflict, pushes and waits for green CI on the new head. The owner's go-ahead
  does not cover a conflict resolution: show it and ask again.
- **A merge is not a release.** Release only when the owner tells you to. The
  owner may wait for several cards to merge and release them together. Before
  you start, say which `main` commit and which cards the release contains. The
  instruction covers that one release and is then used up.
- A release always comes from `main`, after the merge, never from a branch.
- After the release, set every card in it to **Released**, tick its last box
  and close it.

### 1.10 Release records

Right after a release is live and verified:

1. Branch `record/<NAME>` from `origin/main` (`<NAME>` is the release name,
   for example `NAV258`).
2. Add the release entry at the top of "Repository and delivery" in
   `AGENTS.md`, its `docs/` record and the `docs/progress.md` entry. A record
   branch may change only `AGENTS.md` and `docs/`; anything else is a card.
3. Commit, push, open the pull request and merge it at once
   (`gh pr merge <number> --repo arshia-rgh/BoosterPlus --merge --delete-branch`).
   This needs no owner permission and no CI before the merge (the push to
   `main` still starts a `main` run).

### 1.11 GitHub enforcement

The repository is private on a free GitHub plan, where GitHub offers neither
branch protection nor rulesets. The tracked hooks in `.githooks/` enforce the
rule locally. If the owner upgrades to GitHub Pro, add a ruleset on `main` that
requires a pull request and blocks force-pushes and deletion.

## 2. Standing rules

### 2.1 Repository and checks

- One Git monorepo with independent `backend/` and `frontend/` projects. Keep
  their dependency graphs, builds, Dockerfiles and Makefiles separate.
- Never discard remote work or another person's work. Files you did not create
  (prototypes, cameo, proposals, brand sources, load-test edits) stay untouched
  and out of your commits.
- The commit gate picks its checks from the staged paths, by the same areas as
  CI (card #1032), and runs a fast subset of each area (owner, 24 December
  2026, card #1036):
  - `make check-repository` always runs.
  - A backend path adds `make -C backend commit-check`: the format, module,
    generated-code and lint checks, and the race tests of the staged packages.
    Every package is tested when the gate cannot tell which, or when a staged
    package has no tests of its own (a migration, the API contract).
  - A frontend path adds `make -C frontend commit-check` (contract, i18n,
    format, typecheck, lint, the e2e load check and the dependency audit) and
    a Vitest run without coverage: the tests whose imports reach the staged
    files, plus every test that reads files itself, through an `fs` or `?raw`
    import (the stylesheet guards).
    A staged `package.json` or tool configuration selects no tests of its own.
  - A few paths also count for another area (the lists are `AREA_INPUTS` in
    `scripts/commit_gate.py`; for example `docs/catalog` and `docs/legal` are
    backend inputs). A production path and other documentation add nothing. A
    path the gate does not know (root build files, workflows, hooks, scripts)
    adds the backend and frontend subsets.
  - Only CI runs the rest, before every merge: everything else in the two
    `stage-check` targets and the production preparation check. That is the
    complete Vitest run with its coverage thresholds, the builds and bundle
    budgets, the server and portal tests, every Go race test, `go vet`, the
    backend script tests, `go mod verify`, gosec, govulncheck, the migration
    check and the binary builds.

  `make stage-check` and `make deploy-check` run the full checks by hand. The
  complete suite (`make full-gate`) runs only when the owner asks for it (14
  October 2026). Never report a passed gate or a focused run as a full pass.
- Add or update a regression test with every behaviour change, and run the
  affected integration and browser scenarios. Never delete coverage, skip a
  failing check, lower a threshold or suppress a finding to get a pass. A narrow
  suppression needs an inline reason and review.
- Never say a check passed when it did not run. Keep failed runs, failed review
  rounds and failed release attempts as evidence, and record what was not
  covered (for example Safari, real devices, screen readers, signed-in live
  journeys) in `docs/progress.md` and the release record.
- A failing test found during a card is fixed in that card or recorded as its
  own card, and the card number goes wherever the failure is mentioned. Never
  record it only as "pre-existing" (card #421, 7 December 2026).
- Security findings are fixed, not accepted. An acceptance needs the owner's
  exact words and covers only the exact findings named.
- Tests use isolated resources. Never run destructive tests, load tests, live
  purchases, invoices, payouts, supplier orders or messages against production
  without the owner's bounded authorization for that one test.
- Keep tools pinned and lockfiles committed.

### 2.2 Architecture and security

- Follow `BOOSTER_PLUS_SPEC.md` and `IMPLEMENTATION_PHASES.md`.
- Go backend with Ent for queries. Schema changes are explicit SQL migrations
  in `backend/migration/`, run by the Cobra CLI. Never use Ent or Atlas
  migrations or automatic startup migration, including in tests.
- Migrations are forward-only. Never run `db migrate down` on production and
  never start an older application against a newer schema. A schema change
  needs a migrated-schema `database.Ready` and API-startup regression before
  activation.
- Sign-in is passwordless (Google or email). Staff complete an authenticator
  check at every sign-in; protected actions accept one recent factor.
- Customer, admin and booster are independent accounts with separate sessions,
  hosts (`playoragames.com`, `admin.`, `pro.`) and permissions. The admin and
  booster builds contain no 3D scene code.
- Money: purchases debit the customer's USD wallet; NOWPayments only funds
  wallets; every wallet entry is idempotent; refunds and sale credits are
  deliberate staff actions; withdrawals are manual, proof-backed BSC-USDT.
  Automatic payouts and customer deletion stay disabled until the owner turns
  them on. A provider failure never grants payment success, and there is no
  payment-success simulation or bypass: `PAYMENTS_ENABLED` only pauses new
  checkout.
- Wallets: customers and boosters have separate wallets; admin and owner
  identities have none. Owner grants are spending credit that cannot be
  withdrawn. A refund restores the original cash or credit source. Customers
  never see booster pay state.
- Booster pay and seller proceeds for an order that spending credit paid for,
  fully or partly, become cash only when the owner approves them; the approval
  is the payment. The server enforces it from the order's stored funding
  sources, final pay after a refund included. Staff see how the order was paid;
  customers, boosters and sellers never do. Accepted agreements and pay already
  released do not change (25 December 2026, card #1076; `AGENTS.md` says who
  decided).
- Account sales: 10% seller commission and 5% buyer commission on the same
  base. Accepted agreements keep their own terms.
- Discounts never stack and never go below supplier cost or what PLAYORA paid
  for an account. Administrators may set up to 50%, the owner up to 90%. The
  price floors are in `docs/discounts-2026-10-23.md`.
- Game sign-in credentials travel only through the protected chat form.
- The production style policy is `style-src 'self'`: no server-rendered inline
  styles.
- `internal/shortcache` is only for public reads that are the same for every
  visitor; never prices, stock, discounts or sessions. Run exactly one worker.
- The storefront language prefix is recognised in two places, `serveCustomer`
  (server) and `pathLocale` (app). Change them together.
- Shop: one supplier per listing, at most one supplier order request per paid
  order, no automatic retry or fallback. Supplier names, costs and markups are
  never shown to customers. FazerCards voucher and code purchases stay
  disabled; Vendoria is not configured.
- The MLBB depth map (`mlbb-depth-768.jpg`) is never published by any build.
- Keep personal data, game credentials, provider secrets and codes out of logs,
  commits, public files and payloads that do not need them.
- Never invent prices, payout terms, stock, statistics or guarantees. Accepted
  contracts, agreements and published policies are never rewritten.
- A missing business decision blocks only the feature that depends on it. Ask
  the owner; do not guess.

### 2.3 Localization

Follow [docs/internationalization.md](docs/internationalization.md). Every new
or changed application-owned user-facing string must use localization, including
accessibility labels, validation, errors, notifications, loading and empty states.
Update all seven catalogs (`en`, `ar`, `fr`, `id`, `ja`, `zh-Hans`, `ru`) together.
English is the source and fallback; Chinese means Simplified Chinese. Use the
established namespaces, stable meaningful keys, complete messages, named
placeholders and locale-aware plurals. Never use copied English as a translation.

Use the shared locale-aware date, time, number, percentage and currency
formatters, preserving actual currencies, exact amounts and intended timezones.
Keep components compatible with Arabic RTL, mixed scripts and longer text.
Preserve user/third-party content and identifiers. Run the guide's localization
checks and relevant behavioral/layout checks before marking work complete, and
update the guide when architecture or conventions change. Record native-speaker
review needs. Scheduled emails remain English by explicit owner decision.
Storefront languages live in the path (`/ru/...`, English unprefixed); admin and
booster use `?lang=`.

### 2.4 Design

- The approved design is the Claude Design canvas **PLAYORA redesign**
  (<https://claude.ai/artifact/VQYaFaqtKLV4UHpENpEwCN>: every page, each drawn
  at 1440, 768 and 390 px) and the **PLAYORA design-system artifact**
  (<https://claude.ai/artifact/7Tdq4h12Hw8rcxpRHAPYDK>), which is the source
  of tokens and components (owner, 13 December 2026). `DESIGN.md` (repository
  root) is their written form. Read it before any UI, styling, layout, motion
  or component work, and follow its tokens and rules. Where `DESIGN.md` and
  the canvas disagree, the canvas wins and `DESIGN.md` is corrected through a
  card. Both artifacts are kept up to date: a gap or a difference is drawn
  there first, then built (1.6; owner, 22 December 2026). Never upload
  `mlbb-depth-768.jpg` or anything from `frontend/app/home/world-depth/` to
  either artifact.
- The identity: deep green-black ground, dark only, no motion near money,
  staff panels plain. Jade is for actions and selection, and also for the
  other uses `DESIGN.md` §3.5 lists, among them success and active status
  labels and discount badges. Champagne is for money and review stars.
  Each game keeps its own colour, the violet Mobile Legends dot included, on
  that game's own markers and as a soft glow behind its art; never on actions,
  money or body text. `DESIGN.md` §3.5 says exactly where each colour may and
  may not appear (owner, 13 December 2026). OS reduced motion, the account's
  **Reduce motion** setting and "Animated scenes: Off" are honoured. Moving
  pictures carry no Pause or Play button (owner, 25 December 2026, #1125).
- The audit invariants in `docs/redesign/00-audit.md` §5 and the rules in this
  file take precedence over `DESIGN.md` and the canvas; where the canvas
  breaks one, `DESIGN.md` says so and the invariant is built. `DESIGN.md`
  §15.17 lists decisions still waiting for the owner; the rule applied
  meanwhile is built, even where the canvas differs, but is not approved.
  A page not yet rebuilt to the canvas follows the version 2 rules for it
  (`git show ab38fc79:DESIGN.md`).
- A design decision the owner made in a release entry of `AGENTS.md` (for
  example the 480 px rank frame, RANK251) stands until the owner changes it,
  or until the page it belongs to is rebuilt to a canvas that draws it
  differently (owner, 13 December 2026).
- Approval of a design does not authorize implementation, merge or release.

### 2.5 Production and releases

- Production is one server, **185.110.191.22**, behind Cloudflare for
  `playoragames.com` only. The newest release entry in `AGENTS.md` names what is
  live and at which schema.
- Derive each release kit from the previous one in `.cache/<name>-release/`;
  do not rewrite it. Kits made before 6 December 2026 look for CI on the exact
  `main` commit: change them to pass the commit's file tree to
  `check_remote_run`, and to take `quality_run` from the built manifest.
- Only the root `playoragames.com` record is proxied by Cloudflare. `admin.`,
  `pro.`, `media.` and mail stay DNS-only, client addresses are trusted only
  from Cloudflare's published ranges, and webmail is reachable over SSH only.
- Every release keeps the backup timer drop-ins and binds
  `BACKUP_JOB_RELEASE_COMMIT` to the release that is live.
- Release helpers must resolve the proxied site name to the origin, must not
  run `manage.validate` against live ports, and must dry-run the smoke check
  against live before activation. A failed smoke stops the applications. The
  server's stable copy of `smoke.py` may still expect page titles from before
  the redesign; pass the shipped titles.
- Check the backup timer (03:00 and 15:00 Tehran) before preflight, and plan
  releases outside about 03:00–05:00, 08:38–13:40 (cleanup) and 15:00–17:00
  Tehran. A failed backup or cleanup never blocks a release (owner, 23 December
  2026). No backup is taken before a release (owner pause, 3 November 2026);
  record the real backup state and never invent a verified backup. Rollback is
  unqualified; a forward fix may be needed.
- Image scans, signatures, schema compatibility, preflight and post-release
  health checks are never skipped.

### 2.6 Ponytail

- Use ponytail mode (the `ponytail:ponytail` skill, level full) for coding work: the smallest change that fully solves the task, ending each reply with what was skipped or not checked and any risk.
- It works inside this file, `AGENTS.md`, `DESIGN.md` and the review gates. It never removes a required check, test, review round, owner decision, security or privacy rule, or anything the owner asked for.
