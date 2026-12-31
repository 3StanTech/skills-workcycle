---
name: work-audit
description: >-
  Audit that auto-fixes clear issues before commit, at Light depth (1 auditor,
  3 lenses) or Full depth (fleet, 7 lenses) chosen by a triage verdict; modes
  `report`, `fix` and `resume <findings-file>`; /implement runs it as its final review, with
  the auditor and depth named or confirmed by the owner. Trigger: /work-audit, $work-audit, "audit our work", "check what
  we built", "work audit". Scopes: this session (default), a commit range, or a
  plan/roadmap's repos and live targets, or a whole project (`project`: "audit the whole site",
  "find every bug in this app"). Host-neutral (Codex and Grok have no
  built-in review). Use when something was built and needs a thorough check
  before committing. Not for diff-only bug hunting (in Claude Code use
  /code-review), code-quality cleanup (/simplify), or wiring-only QA
  (implement's wiring-check reference). Commits only on an explicit go in the
  request.
---

# Work-Audit

Fresh agents verify the work in scope, fix the unambiguous, and leave a clean commit handoff.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption.

**Cloud session** (`CLAUDE_CODE_REMOTE=true`): the audit never runs there (a `project` scope's first pass may). Follow [cloud sessions](references/cloud.md) instead of Phase 0. A session on the owner's machine that receives such an audit (its paste line says "cloud hand-off", or names a pushed branch and SHA) reads the same file first.

## Invocation

```
/work-audit [light|full] [report] [<scope>]
/work-audit fix|resume <findings-file>
scope = session (default) | range <base>..<head> | plan <path> | roadmap <path> | project <path>
```

- `session`: what this session built or changed. `range`: committed work; ownership is `git diff --name-only <base>..<head>`, and dirty files outside it are not ours. `plan` / `roadmap`: the repos, commits and live targets the doc lists.
- `project`: a whole site, app or repo, older faults included. A first pass sweeps, fixes and guards it; the phases below then audit that pass. Read [project scope](references/project-scope.md) first.
- **Depth** named in the request, or already chosen after triage, is used without asking. Otherwise run triage and ask one depth question with its verdict as the recommended option; with "no questions" the verdict is used. "Ask after triage" is a deferral, not a depth.
- **Mode:** normal, `report` or `fix`. Start here in the findings file records it, with any depth and auditor already chosen; every rewrite, resume and hand-off keeps them. Only an explicit `fix` turns a `report` into changes.
- **`report`:** run Phases 0–4 and 7 only. The findings file stays `Status: Open` and gains `## Fix queue` (each unambiguous or owner-chosen fix: file, locus, fix) plus `Recorded at: <repo>@<HEAD sha>` per repo, with the content hash (`git hash-object <file>`) of each scoped file that differs from that commit (file mtimes for `--files` scopes). Its `## Unproven` list stays for the fix run.
- **`fix <findings-file>`:** the go to fix what a `report` found. A report that was cut off is finished first, still in `report` mode and with this `fix` command as its Next; then set the mode to `fix`. If any repo HEAD or file changed since `Recorded at`, re-check that each queued item still applies; drop and note those that do not. Then run Phases 5–7 on the whole queue, whatever the scores. With an empty queue but an unproven list, go straight to Phase 6's last look. A `project` scope's queue goes to [project scope](references/project-scope.md) step 5 instead. On an unfinished normal or `fix` run, `fix` means `resume`.
- **`resume <findings-file>`:** continue an unfinished run of any scope in its recorded mode, at its first unfinished step or phase, after re-checking its `Verified` line.

## Core rules

- **Product first.** A real product bug keeps the audit open; a problem in the checks alone never does.
- **Fix what matters now; file the rest.** Every finding gets a score, frequency × severity (each 1–10). 5 or more is fixed now, small stuff included; under 5 is filed and the owner is told. Do not design for rare or future cases nobody asked about.
- **Pause and ask only for** (1) irreversible destruction (delete a file the work did not create; drop a DB column) and (2) genuine ambiguity (two valid fixes, and the wrong pick makes it worse). Neither is ever auto-applied.
- **Prove in reality.** Walk every realistic usage path and, where executable, run the proof.
- **A claimed number is not proof.** A score, load time or catch rate the work reports about itself is written "claimed" until an auditor has checked how it is measured and measured it again.
- **Stay in scope.** Anchored in the scope's work, following ripples outward; never fix the unrelated, not-ours or uncertain files without a human decision. The biggest risk is a shared tree.
- **Read-only auditors; writers partitioned by file.** The main session briefs and triages; agents read and fix.
- **Never commit without an explicit go;** never stash or rewrite history. Audit and release are separate jobs.
- **Report partial coverage.** Never imply parallel coverage for a sequential run.

## Depth

| | Light | Full |
|---|---|---|
| Auditors | 1 | one repo: 3 (A plan fidelity + ripple; B correctness + sequence simulation + security lens; C cleanup + system fit). More repos: one per repo, all 7 lenses |
| Lenses | 2 Correctness, 3 Ripple, 5 Cleanup | all 7 |
| Proof | the project's mechanical checks (type-check, lint, tests, build) + one realistic usage path | every realistic path; live walk by the dispatcher |
| Fixes | scored 5+; unambiguous only | scored 5+ |
| Last look | part of every re-check, so a clean re-check is also the last look | one fresh auditor, after the last product fix |

Rounds are the same at both depths (Phase 6).

## Findings file

`<work folder>/audits/<YYYY-MM-DD>-<slug>.md`: the plan's or roadmap's work folder, else a new one; without a workcycle root, `<handoffs-root>/audits/` ([paths](../handoff/references/paths.md)). Never inside a product repo. Written from Phase 1 onward and updated after each phase, so it is the resume point for a cut-off audit; `/handoff now` points at it.

Sections, in order (Light uses the same ones, short): `## Start here` (goal and scope, Mode, steps or phases done and left, `Verified` with each repo's HEAD, Read first, Next = `/work-audit fix <this path>` after a finished `report`, the commit flow once Closed, else `/work-audit resume <this path>`, "No `/handoff` needed"), Brief (with the triage lines), Findings, `## Unproven` (the auditors' lists merged, or "none"; the last look ends each line with exactly `· holds` or `· accepted by owner YYYY-MM-DD`, any evidence in a field before it), Triage, Fixes, `## Re-check` (whenever fixes ran), Checks, `## Filed, not fixed`, `## Open items` (questions and findings still open), `Status: Open | Closed`.

`## Re-check` begins with `Judged at: <repo>@<sha>` per repo, plus the content hash of each scoped file that differs from that commit (mtimes for `--files` scopes). Then every re-checked finding and every NEW one, the last look's included, gets a verdict line with its latest verdict; each PARTIAL, NOT FIXED or NEW one also gets a Leftovers line with the same id. A NEW product item that is under 5 or pre-existing goes to `## Filed, not fixed` instead and gets no verdict line.

```markdown
### Verdicts
- <finding id> · <FIXED | PARTIAL | NOT FIXED | NEW> · <product | checker>

### Leftovers
- <finding id> · <PARTIAL | NOT FIXED | NEW> · Fixed by: <fixer's tier, e.g. `claude-opus-5-6 high (bump)`> · Verified by: <the auditor's or an owner-named reviewer's tier, or "none"> · <FIXED | Open | Accepted open by owner YYYY-MM-DD | Filed as checker YYYY-MM-DD>

## Filed, not fixed
- <finding id> · F×S=N[ · Pre-existing] · <product | checker> · <what> · <Filed | Fix requested by owner YYYY-MM-DD | Accepted by owner YYYY-MM-DD>
```

**Checks:** each failed check gets one [failure-record](../implement/references/verification.md#failure-record) line. An `unknown` one stays in Open items until it is classified or the owner accepts it, which works once: the second time it appears, its cause is traced.

**Closed** needs open items "none"; an outcome on every Unproven line; every Leftovers line FIXED with `Verified by` different from `Fixed by`, accepted open by the owner, or (checker only) filed as checker; and the owner's Phase 7 answer for each product item filed before that question, unless the request said "no questions". Of these, `doc_check.py --kind findings` checks only each Unproven line's outcome, that every verdict other than FIXED has a Leftovers line, and how each Leftovers line closes. Check by hand: open items "none", no Unproven section or verdict line missing, and the owner's Phase 7 answers as above. `/end` archives closed files.

**Last write:** run the cold-start gate (`~/.agents/skills/handoff/references/cold-start-gate.md`) on the file at the end of Phase 7 and whenever an audit stops early; a Closed file needs only the doc check and the publish step.

## Flow

Phases 0, 1 and 4 run in the main session; the rest go to agents when available, else sequential passes.

### Phase 0: Triage and roster

1. Run `python3 ~/.agents/skills/work-audit/scripts/triage.py` with the scope's repos and `--range`, `--worktree` or `--files` (non-git work: add `--base-dir <snapshot>` to count real diff lines; `--scope-kind plan|roadmap` when relevant; each client root listed under `work-audit client roots` in `~/.agents/local/workcycle.md` as `--client-root`). Print its three lines verbatim in chat. The owner may override the verdict.
2. **Auditor:** always named by the owner. First hit wins: the request ("reviews" or "reviewer" means the auditor), the plan's Reviewer field (older plans may name it in a column), then a question (model + effort, from `python3 ~/.agents/skills/stance/scripts/route.py menu`, none preselected). Read-only, lane A, any family. The re-check uses the same tier. **Fixer:** the plan's named implementer, else asked.
3. **Release authority** comes from the request; the default is never to commit. **Live targets** are those the plan lists; default none.
4. Ask only for values still missing (a tier nobody named, an uncertain scope); when all are known, ask nothing.
5. **Plan-only turn:** read-only auditors still run; fixes wait for a later typed `/work-audit`.

**Fallback:** if `route.py` or the agent route is unavailable, the main session runs the lenses as sequential read-only passes, then fixes, and the report says "sequential, no Orchestration". A Full audit's last look still needs a fresh reader: leave the file Open with the last-look brief in it and give the owner the paste line for a new session, or ask whether this session's own look is enough.

### Phase 1: Brief

A tight map for blank agents, in the findings file:

- What was built or changed, in which scope mode, and what the plan required. Every number the work claims about itself is listed as a requirement.
- Which files were touched, **via edits and via shell** (scripts, moves, deletes, generators); in `range` mode the range's list, in `plan`/`roadmap` mode the doc's repos, commits and live targets. **This list is authoritative for ownership.**
- Which systems the work plausibly touches (docs, configs, indexes, sibling files).
- **Incident checklist:** when `~/.agents/local/workcycle.md` has a `work-audit incident checklist` section, read the file it names and copy in only the items whose trigger matches the diff or file list. No section: skip, and Coverage says "no incident checklist". (Item format and upkeep are in that file; an item is `<id> · Trigger · Check · Source`, added when the same miss has happened twice or the owner asks, and only if a diff can show its trigger; deleted once a script or hook enforces it.)

### Phase 2: Recon

One recon agent, or a sequential pass, compares on-disk state with the brief (`git status` and `git diff HEAD`; `git diff <base>..<head>`; each listed repo and commit) and classifies every changed file as **ours / not-ours / uncertain**, by evidence, not by how it looks.

- Fix-eligible only if it is in the brief. In `session` mode, known shared meta files (instruction file, docs, memory index, indexes) also qualify; in the other modes a file outside the scope qualifies only once the brief is expanded with evidence; otherwise it is a question.
- Everything else dirty is not-ours and untouched. Uncertain becomes a question, never a silent fix.

**Judge files** are changed files that judge this work: tests, CI workflows, hooks, lint and type configs, checker scripts, the audit's own rule files. A change does not edit its own judge unasked:

- Asked for by the plan or request: one line in the brief, and Coverage names it.
- Not asked for and weaker than before (an assertion deleted or loosened, a test skipped, a threshold raised, a hook or CI job disabled): a finding with Clarity `ambiguous`, so it is a pause case.
- A rule file changed without being asked for: judge by its base version (`git show <base>:<path>`).

### Phase 3: Audit (read-only)

Auditors per the depth table read freely, follow ripples into connected files, simulate usage, write nothing, and return:

`File · Line/locus · What is wrong · Evidenced by · Suggested fix · Clarity (unambiguous / destructive / ambiguous) · Score (F×S=N, one-line reason) · Class (product / checker) · Origin (ours / pre-existing, with the evidence)`

- **Frequency:** how often a real user or run meets it; 1 = needs a contrived input, 10 = every use. **Severity:** 1 = cosmetic, 10 = data loss, a serious security hole or a blocked user; a lesser security fault by its real impact.
- **Class:** `product` is what the work delivers: shipped code, pages, data, config, and the docs people follow. `checker` is what only judges the work: tests, probes, evidence scripts and indexes, audit notes. When the work was asked to build or change a test, script, hook or skill, that deliverable is `product`. The auditor sets the class; the dispatcher may move a finding from checker to product, never the reverse without the owner.
- **Origin:** `pre-existing` only on evidence that the defect is in the scope's base (`git show <base>:<file>`, or the file before the session) and the work neither caused nor worsened it. A stale reference the change created is `ours`.
- **Unproven:** each auditor also returns `### Unproven`: every requirement in the brief whose behaviour in the product it could not show working (`<requirement> · <what is missing>`), or "none". A missing or weak proof of a product requirement is never only a checker finding: the check's own defect is `checker`, and the requirement it left unshown goes on this list.
- **Incident items** in the brief get one line each (`<id> · holds | broken · <evidence>`); a broken one is a finding.

**Live walk:** with live targets, the dispatcher runs the browser walks itself; agents never do.

### Phase 4: Triage

Deduplicate, discard false positives, confirm or correct each score, then sort:

| Finding | Goes to |
|---|---|
| Unambiguous, 5+, product or checker | the fix pass |
| Destructive or ambiguous | a question to the owner; a fix that depends on it waits |
| Under 5 | `## Filed, not fixed` |
| Pre-existing, any score (a non-security checker item another fix depends on aside) | filed, marked `Pre-existing`; the owner chooses among the product ones in Phase 7 |
| Pre-existing **security**, scoring 5 or more or needed by another fix | an owner question now: chosen, it joins this fix pass (in `report` mode, `## Fix queue`) and its line reads `Fix requested by owner YYYY-MM-DD`; declined, `Accepted by owner YYYY-MM-DD`; under "no questions" it stays `Filed`, listed first in the report and in `## Open items` |

In `project` scope the two pre-existing rows, and the owner's choice they need in Phase 5, follow [project scope](references/project-scope.md) step 7 instead.

What the owner already answered stays answered, also when an auditor finds it again.

A filed finding whose fix another finding depends on is fixed with it, and the report says why. When that filed finding is a pre-existing product or security one, both wait for the owner's answer to it: chosen, they run Phases 5–6 together; not chosen (declined, or "no questions"), the dependent goes to `## Open items` as blocked by it, and the report says so.

Review the threshold and the incident checklist after three audits: if nothing was filed, or the owner asked to fix most filed items, say so in the report.

### Phase 5: Fix pass

Fixes go to the named implementer as ordinary repairs (stance §6 ladder), one writer per file; a sequential pass fixes one file at a time. **Fix agents never touch git** (no `add`, `stash` or `commit`). Each fixed bug leaves a check, shown failing on that bug first ([regression guards](../implement/references/verification.md#allowed-automated-tests)). A filed checker item that another fix depends on, pre-existing or not, is fixed here with it, without a question, unless it is a pre-existing security one: that waits for the owner's answer (Phase 4). Any other pre-existing finding goes in only when the owner chose it, with any finding that waited on it; pre-existing findings keep their Origin and are not logged against the fixer.

### Phase 6: Re-verify

The re-check (auditor tier) confirms fixes hold and nothing new broke, **by execution** where possible. Its brief carries every earlier report and verdict, the class sweep and the sibling list. It probes the fixed loci and the listed siblings first, then whatever the fixes changed; it does not rerun every lens from scratch.

**Rounds.** Fix and re-check again only while a **product** finding scoring 5+ is open. A fix the owner asked for that is not FIXED counts as one, whatever its score, everywhere this phase says "product finding scoring 5+"; only the effort bump keeps to the score. There is no round limit; the limits are per finding:

| After a re-check | What happens |
|---|---|
| Product 5+, not FIXED, or NEW and ours | another round (class sweep first, bump if it applies). From round 3 on, each round gets one status line on the progress checklist (in chat without one), not a question |
| Product 5+, PARTIAL or NOT FIXED in two re-checks | ask the owner: redesign / escalate to Full / a tier they name / accept as open |
| Product, NEW, under 5 or pre-existing at any score (security: Phase 4's row) | filed like any other: no round, no bump, not a leftover |
| A fix the owner asked for, not FIXED | a product leftover whatever its score: same rows as product 5+ |
| Checker, not FIXED | final after its one fix pass: `Filed as checker YYYY-MM-DD`. No question, no bump, no further round |
| Checker, NEW (from a re-check or the last look) | filed the same way, with no fix pass once no product finding is open |

Product leftovers also go to `## Open items`, and the file stays Open until they close.

- **Who closes a leftover:** the auditor, another reviewer the owner names, or the owner by accepting it as open. The fixer's own probes, suite runs or reading of the diff are implementation evidence and never close one.
- **Class sweep, before any second fix:** for each product leftover the fixer first writes in Fixes whether it is an instance or a design flaw; the failure class in one line; every sibling it can name (other input forms, orderings, repeats, negations, empty cases). It fixes all of them in one pass and lists them for the auditor to probe. A design flaw is reported to the owner before any fix.
- **Effort bump, once per audit:** when the first re-check marks a product item scoring 5+ PARTIAL, NOT FIXED, or NEW caused by a fix, the same model fixes the leftovers, at the effort its fixer's level gives (levels from `route.py menu`). Below `xhigh` with a next level at or below `xhigh`: raise to that level. At `xhigh`: a fresh agent at `xhigh`. Above `xhigh`, or below it with no such next level: ask the owner. A handover the owner ruled out (no agents, or a sole or session-only implementer), or `route.py` unavailable, is always a question instead. Otherwise one line goes on the progress checklist (in chat without one), not a question: "Re-check 1 left N items; fixing at <model> <effort>". A coverage gap alone is not a trigger.
  - Delegated fixer: relaunch its task at that effort with the leftovers, the class sweep and both reports.
  - Session fixer (Chillin): hand the leftovers to one agent, same model, at that effort, with a context packet. The session stays integration owner, leaves those files alone meanwhile, and re-runs acceptance.
  - Log it at close: `route.py log … --repaired-by fresh-helper --note "effort-bump <from>→<to>"`.
- **When the bump is a question,** offer the four options above. When the same file or function produced leftovers twice, recommend "stop and redesign" and say why. A standing go to commit and push covers releasing verified work, not deciding what counts as verified.
- **Engine coverage:** when the work has owner-approved scenarios, the re-check lists each code path the fixes changed against the scenario engines that cover it, and which were rerun after the fix. A covered path whose engine was not rerun is a NEW finding ("coverage gap"): rerun the engine. Its scenario counts as unproven until then.

**Last look (product only).** Required once a product fix ran or any requirement is still unproven, and no product finding scoring 5+ is open. It asks one question: does the product do everything it was asked to do?

- **Who.** Light: every re-check brief includes it, written as below. Full: one fresh auditor at the auditor tier, a new session that is given no earlier report.
- **Brief.** Every requirement and approved decision of the work, the changed product files, and the unproven list as plain requirements. Leave out the checkers, their evidence and what earlier rounds found or fixed.
- **Task.** Settle each requirement in the product itself, by running or reading it, in every mode, state and size the requirement names; a passing check is not proof. Return one line per requirement (`holds | broken | needs a browser`, with the evidence) and product findings only. The dispatcher runs what needs a browser as a live walk.
- **Result.** A product finding scoring 5+ reopens the rounds (a pre-existing one is filed instead); after that fix, the last look repeats only on the requirements the fix could affect. A requirement nobody can settle goes to the owner; it is never filed as checker.

**Stale verdicts.** Before Release and before Closed, compare the current state with `Judged at`. A scoped file that changed since (edited again, newly dirty, or committed) is re-checked, that file only, with the history brief.

**Clean re-verify** means no product finding scoring 5+ is open and the last look, when required, is clean. Filed checker findings block nothing by themselves, but a gate that is still red or unexplained does, whatever its class, until it passes; the one exception is an `unknown` failure the owner accepts once ([failure record](../implement/references/verification.md#failure-record)).

**Release (explicit go only):** with "commit and push" (or equivalent) in the request, after a clean re-verify and once every owner question that can add to the fix set (Phase 4's pause cases always; its security question and Phase 7's unless the request said "no questions") is settled and the fixes it added are re-checked clean, the dispatcher stages exactly the reported fix set, commits with no attribution, pushes, and runs `~/.agents/scripts/wait-ci-deploy.sh` in the foreground, reporting its result. `report` mode never releases.

### Phase 7: Report

Short summary: scope, depth and verdict; what was audited, fixed, and waiting on the owner; the findings file path. The fixed list is exactly the set the commit step picks up. End with "Clean — run the commit flow when ready" (the workspace's own flow), or the release result when a go was given. In `report` mode, end with the Fix queue count and `/work-audit fix <findings-file>`.

**Filed items:** list all with their scores. Checker ones are listed only, never asked about (a pre-existing security one from Phase 4's row was asked there). Items answered in Phase 4 are listed with that answer, not asked again. For the product ones not yet answered, ask one multi-select question, after the last look so that everything found so far is in it: which to fix (none preselected; pre-existing ones scoring 5 or more first). Chosen ones, with any finding that waited on them, run Phases 5–6 (in `report` mode they join `## Fix queue`) and their lines read `Fix requested by owner YYYY-MM-DD`; the rest read `Accepted by owner YYYY-MM-DD`. Under "no questions" they stay `Filed` and the report says so. This question is asked once per run (a `fix` after a `report` asks its own): a pre-existing product item found after the answer stays `Filed` and is listed in the report (a security one in Phase 4's row still goes through it).

**Coverage (required):** parallel or sequential; depth; lenses skipped; not-ours files left alone; rounds run; last look (who, result, or why not required); effort bump used (from → to); leftovers and who verified each; filed count, with checker items listed; judge files changed; checklist items matched (ids), or "no incident checklist".

## The 7 audit lenses

1. **Plan fidelity** (Full): was everything in the plan built? What is missing or drifted? When the work builds from approved design decisions, compare the client-facing journey with them: a visible change they do not cover (a new control, label or interaction) is raised to the owner as a decision before release, never auto-fixed or silently kept ([mock to code → Approved decisions](../implement/references/mock-to-code.md#approved-decisions)).
2. **Correctness & bugs:** broken logic, half-finished edits, wrong values, false claims, a new check never shown failing on the fault it names. When the scope touches UI motion, also apply `animation-performance` and `review-animations` per the [motion skill map](../implement/references/ui-build/motion.md#skill-map); if they are not installed, apply the house rules there and say so.
3. **Ripple & contradictions:** did connected files (docs, `CLAUDE.md`/`AGENTS.md`/`master.md`, indexes, sibling configs) move with it? A stale reference elsewhere is a defect. So is a new file nothing refers to, or one that breaks the project's naming conventions.
4. **Sequence simulation** (Full): walk every realistic usage path end to end. For UI or stateful work, first list the implicit states and transitions ([usability → hidden states](../implement/references/ui-build/usability.md#feedback--system-status)) and walk each.
5. **Cleanup & clutter:** temp files, dead code, commented-out blocks, orphaned references, debug output.
6. **System fit & sustainability** (Full): maintainable, or a fragile one-off hack?
7. **Security & production readiness** (Full): checklist in `references/security-lens.md`.

A second session may run the audit and report through the host's messages; the coordinator relays its questions.
