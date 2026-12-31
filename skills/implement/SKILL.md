---
name: implement
description: >-
  Execute a clear, authorized implementation plan from any source; verify and
  report the result. Trigger: /implement, $implement, "implement the plan",
  "execute the plan".
---

# Implement

Execute a clear, authorized plan. It may be user-authored Markdown, a create-plan
artifact, or another unambiguous durable plan. Filename and provenance do not grant
authority.

**An explore doc is not a plan.** If the path is an explore or explore-design doc
(`explore-*.md`, or a doc whose Status is `Explored`), or the work came out of
explore and no create-plan plan exists for it yet, write nothing. Say "No plan
exists for this yet" and offer `/create-plan <path>` as the next step. Ad-hoc chat
requests that never went through explore are unaffected.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption.

---

## 1. Understand the plan

1. **Read the plan file fully.** A plan path is the resume point: read the plan's Start here
   and Read first, and do not run a roadmap Resume. When the plan has a **Carried from
   roadmap** section, open the roadmap only at the sections it cites (Locked decisions,
   Guarantees); do not re-read superseded handoffs or the full explore doc. Re-check the
   plan's Verified line cheaply (each repo's HEAD and `git status --short`, reused test
   infrastructure's expiry); report any mismatch in one line and fold it into the plan before
   work. Run `python3 ~/.agents/skills/roadmap/scripts/doc_check.py` on the plan, with
   `--require-decisions` for known new plans; its warnings are not authorization. Capture the
   baseline Git status in each repo.
2. **Check prerequisites.** Open questions, or missing external resources or user decisions,
   are blockers: stop and ask. If the plan is incomplete or ambiguous, ask; never invent
   requirements it does not state.
3. **Confirm authorization:** the user's current request must authorize
   implementation. A `Draft`, `Ready`, or `Explored` label is not permission.
4. **Resolve the stance, then who builds,** before any source change. The current request
   decides; the plan counts only where the request says nothing about stance or delegation.
   Within each, first match wins:
   - **A limit on delegation** (sole/session-only implementation, no agents/subagents): Chillin,
     whatever stance or roster is named beside it, a plan's roster included.
   - **A named stance:** use it.

   Neither in the request nor in the plan: Vibin, and write “No stance was specified, so I’ll
   use Vibin.” on the progress checklist (in chat without one). A request that names only another implementer keeps the plan's stance, but ends a
   plan's Chillin or solo limit: then Vibin, and say there in one line that naming them ended it.

   A stance does not select or launch a model. Record any named implementer; with none named and
   delegation not otherwise authorized, this session may build, whatever the stance.
   - **Chillin** means the session implements everything itself. One helper is allowed, only for
     an independent review, a missing capability or the audit effort bump; the final audit has
     its own auditor. An explicit no-delegation instruction also rules out that optional reviewer
     or capability helper, and headless substitutes.
   - **Read `~/.agents/skills/stance/SKILL.md` first** when work is delegated, the stance is
     Vibin or Tweakin, or work-audit Phase 6's effort bump applies; it owns tiers, routes,
     packets, ownership, the failure ladder and the outcome log. A plain Chillin run does not
     need it. GPT/Grok or other headless agents launch through
     `~/.agents/skills/headless/SKILL.md`.
   - Without the Orchestration bundle (no `~/.agents/skills/stance`) this session does everything:
     no helper, no tier resolution, and every rule about rosters or delegated tasks is skipped.
5. **Honor the plan's Orchestration section.** A roster there is the approved dispatch: run its
   waves in order with the exact model ID, effort, speed, route, lane and file ownership per
   task, and the stated stance and reviewer. Do not re-plan, re-split tasks, or change tiers. A
   roster value that is missing or not in the route's catalog is a blocker to ask about, never a
   substitution. The `/implement` request is the launch authorization for the listed tiers; an
   implementer named in the current request overrides the plan's roster (split and route it per
   `stance` before wave 1). A delegated task with neither tier is asked, for that task only.
   Claude Code `subagent` rows launch with no pause between planning and wave 1. A Claude agent
   with no session transcript two minutes after launch has stalled (stance §5).

### References (read only the ones the plan needs)

| Reference | Read when |
|---|---|
| `references/verification.md` | Always, at the verify step |
| `references/ui-build.md` | The plan touches a UI |
| `references/wiring-check.md` | Before calling a build of real size done |
| `references/mock-to-code.md` | The plan builds from an approved mock or image |

---

## 2. Execute by dependency

- Respect genuine dependencies and integration order. Independent reads, checks and disjoint
  owned work may overlap.
- Read every affected file before changing it, write complete files (no stubs or
  placeholders), and verify each change before the next.
- When a step cannot be executed as written, adapt if the intent is clear and document the
  deviation; when uncertain, ask. Skipping a dependency is documented and, when material,
  confirmed with the user.
- Keep the smallest adequate task record outside repositories (scope, who builds, stance,
  dependencies, ownership, session IDs, acceptance, and the state: `planned`, `executing`,
  `verifying`, `repairing`, `final review`, `complete`, `partial` or `blocked`). After
  compaction, recover it before writing.
- Updates, handoffs and results, repairs included, name each task, its manager, who runs it (this
  session, a subagent, or an agent with its launch method), the model, the route and the state on
  launch evidence (planned, running, blocked or finished). Mark missing information unknown.
- The named implementer owns implementation and ordinary repairs. A planner may inspect,
  coordinate, run non-mutating checks, and capture browser evidence but may not take
  over because a launch failed or verification found a defect.

---

## 3. Verify, repair, and final review

1. Run each owner-approved **verification scenario** and attach its artifact
   (`references/verification.md`), then the plan's mechanical checks and **success criteria**;
   note failures and gaps.
2. **After any push**, run `~/.agents/scripts/wait-ci-deploy.sh` in the foreground and
   report its result (CI runs and deploy statuses for the full SHA). `none-found` and
   `timeout` are reported as such, never as passing.
3. **Visual bug fixes:** measure before theorising (computed styles, matched CSS rules,
   scroll vs client size), apply the fix in the browser first (inject the CSS or DOM change),
   screenshot, then commit; screenshot again after deploy.
4. **Final review = work-audit.** After proof passes:
   - **Triage:** run `python3 ~/.agents/skills/work-audit/scripts/triage.py` on this run's scope
     (record `git rev-parse HEAD` per repo before the first change as `<start>`; `--range
     <start>..HEAD` for commits made in this run, else `--worktree`; for non-git work `--files`,
     with `--base-dir <pre-edit snapshot>` when one exists; each client root listed under
     `work-audit client roots` in `~/.agents/local/workcycle.md` as `--client-root`) and print
     its verdict.
   - **Depth:** the plan's recorded depth. With "ask after triage" or none recorded, ask once
     with the verdict as the recommended option and the triage reasons in the question; after a
     **FULL** verdict: *Run Full audit (Recommended)* / *Run Light instead* / *Skip for now*.
     Only an explicit "no questions" request uses the verdict unasked.
   - **Auditor:** the plan's Reviewer field (older plans may use a tier in the roster column);
     if there is none, ask for model + effort. Never start an audit on a tier the owner did not
     name.
   - Run `/work-audit light <scope>` or `/work-audit full <scope>`. On *Skip for now*, run none,
     report "audit skipped by the owner" and recommend `/work-audit full <scope>` as the next
     step.
   - **In a cloud session** (`CLAUDE_CODE_REMOTE=true`, including a Claude Project's cloud
     threads) settle triage, depth and auditor here, then hand the audit to the owner's machine
     per [work-audit → cloud sessions](../work-audit/references/cloud.md) and report the run as
     "audit pending (local)".

Failed checks and audit findings return to the named implementer as ordinary repairs, with
precise evidence; missing core deliverables return to implementation. Rerun checks invalidated
by a repair, and obtain renewed independent review after a material rewrite. Offline fixtures do
not verify live provider readiness.

**Delegated tasks** (stance §6): run the packet's acceptance commands yourself when an agent
reports `STATUS: done`; only a pass counts. A failed smoke test launches the row's fallback; a
first acceptance failure returns to the same agent with the failing output; a second asks the
owner for an escalation tier (any family, never pre-set); a failed escalation is `blocked`. At
close (complete, partial or blocked), write one outcome line per delegated task (stance §7) and
report it.

---

## 4. Update plan status

1. Use `**Status:** Implemented` only when every required deliverable and check is
   complete, the final review included (unless the owner skipped it), with the checks its fixes
   touched rerun. Otherwise use `**Status:** Partial` or `**Status:** Blocked`, and rewrite
   the plan's Start here to the current state (verified-at, next action) so a fresh
   session resumes from the plan alone.
2. Update scenario checkboxes and record one current result per ID in Implementation Notes
   (e.g. S1: passed with evidence, or failed, pending or deferred with reason).
   Run `doc_check.py --closeout --repo REPO PLAN` per touched repo on the proposed status before
   claiming completion. Reconcile warnings, initial state, results and outstanding edits per `end`
   §4. Keep partial work explicit.
3. Append `## Implementation Notes` at the end of the plan: `**Implemented:** <YYYY-MM-DD>`, then
   `### Summary`, `### Deviations from the plan`, `### Issues encountered` with how each was
   resolved (each "None" when empty) and `### Validation and unverified criteria` (evidence for completed checks, and an
   explicit list of unavailable ones).

An owner-approved scenario, or an engine it names, is never listed as unverified: it runs or
it blocks (`references/verification.md` → Reruns after a repair).

Update the plan at its existing path. Outputs and process notes go to the work folder or the
session scratchpad, never into a product repo, a commit message, a branch name or a PR body.

**Roadmap:** when a roadmap governs the work, run the `roadmap` skill's Update step after
the plan status update, and again at each stop that leaves the phase unfinished (owner go
pending, quota exhausted, session ending). At a phase close it follows the gate's "When
create-plan is next" section. Keep wave-by-wave run state in the roadmap's work folder
(`runs/`), not in the roadmap.

**Cold-start gate:** rerun the gate (`~/.agents/skills/handoff/references/cold-start-gate.md`) on the plan at each wave
boundary and at any stop, so its Start here always names the next wave or step and a new
session resumes with `/implement <plan>` alone. A stop in the middle of a task, with detail
the plan should not hold, runs the `handoff` skill (pause mode); if the session must stop
now, run `/handoff now` (urgent mode).

---

## 5. Report

Say what was done, which files were created, changed or deleted, the result of each check and
scenario, deviations from the plan, the plan's new status, follow-ups still open, and for anything built the triage
verdict, the audit result and the findings file path. Then recommend the workspace's commit flow.
**Never commit** or run git write operations unless the user explicitly asks.
