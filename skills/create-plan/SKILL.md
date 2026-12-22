---
name: create-plan
description: >-
  Write a detailed implementation plan before coding; saves
  plans/YYYY-MM-DD-<slug>.md. Trigger: /create-plan, $create-plan, "plan this",
  "write an implementation plan". For durable, cross-session, cross-harness plan
  files (alongside Claude Code plan mode; is the plan mode in Codex/grok-build).
  Use after explore or when the change is clear enough to plan; feeds implement.
---

# Create Plan

Create a detailed implementation plan that captures full context, rationale, and step-by-step tasks so a change can be executed without ambiguity.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption.

**Input:** The requirement to plan: a new command, workflow, structural change, template update, explore doc path, etc. If an explore doc exists at `plans/explore-YYYY-MM-DD-<slug>.md`, read it first and plan from it. An explore doc path is the resume point: start from its Start here and Read first, with no `/handoff`, and re-check its Verified line cheaply (HEAD, `git status --short`, the paths you will plan against); report any mismatch in one line and fold it into the plan's Current State.

**Plan only.** Write the plan and stop: no product source edits, no Grok, Codex or headless Claude launches. A clause in the same message that names a model, effort or stance ("orchestrate to …", "implement using <model> <effort> <tweakin|vibin|chillin>") says **who should implement later**, never that a delegate may launch now; it goes in the plan's **Orchestration** section. `<model> <effort> reviews` (or "reviewer") names the work-audit auditor and goes in its Reviewer field. Implementation starts only on a later `/implement` (or an explicit "now implement" after the plan exists).

---

## 1. Research

1. **Active roadmap first.** If this plan is a phase of an initiative with a living `ROADMAP.md` (the project `master.md` lists it under `## Active roadmaps`, or the user named it), read it before anything else: Resume here, North star, Locked decisions, Guarantees, and this phase's readiness notes. Open the explore doc, mock or other sources it links **only at the sections this phase touches**. Do not read superseded handoffs or closed plans for context the roadmap already distils.
2. **Project instructions and context** (`CLAUDE.md`, `master.md`, or equivalent; memory index or recent handoffs if they constrain the work).
3. **The area being changed:** similar files for the patterns and names to follow, what references or depends on it, and how it connects to existing workflows.

---

## 2. Clarify: always, before writing

Ask **at least one round** of clarifying questions before writing the plan, even for a small or apparently obvious change. Skip it only when the request explicitly opts out ("no questions", "just plan it"). Ask what changes the plan: scope boundaries, acceptance criteria, trade-offs you would otherwise pick silently, constraints research could not settle, and, when a roster was named, any missing model or effort (never speed: it is standard unless the owner says fast) or which tasks go to which named model. Use options where they exist and free text when the question is open-ended. Do not invent product requirements. If more questions surface while writing, ask another round.

Carry confirmed scope, exclusions and the outside check forward. Reopen only changed or conflicting decisions.

- **Verification scenarios:** propose 2–5 user-level scenarios (what runs, the medium-to-hard case, the artifact it leaves) and have the owner approve them in this round (`~/AGENTS.md` → Testing). When the explore doc's Done looks like has an Outside check, at least one scenario runs it, with its Pass and Fail as the acceptance. A plan that adds or changes motion gets a scenario that runs `review-animations` ([skill map](../implement/references/ui-build/motion.md#skill-map)); if the skill is not installed, the scenario applies the house rules there and says so.
- **Auditor, always:** ask for the final-review auditor (model + effort, two questions, no "(Recommended)" label on a tier), even when no implementer was named. Offer the tiers `python3 ~/.agents/skills/stance/scripts/route.py menu` lists, none preselected. Ask only for fields that prior answers and standing policy leave open.
- **Audit depth:** honor an explicit depth. When standing policy says ask after triage, record that and never ask about timing; otherwise offer Light, Full or ask after triage. The audit always runs on the owner's machine, so a plan meant for a cloud session ends its build steps with the push (owner's go), never with the audit itself.
- **Roadmap phase:** ask, every phase, for the implementer roster (model, effort and stance, unless the request already named them) and for permission before creating test infrastructure (databases, branches, preview deploys, anything paid, shared or holding real data), even when the previous phase's answer looks obvious. Local disposables (temp folders, throwaway local repos, temp browser profiles, local servers) need no permission; name them in the plan instead. If a test environment recorded in the roadmap is still valid, offer it as the first option.
- **More than one phase emerging:** if the plan turns out to need 2 or more phases that each need their own plan, and no roadmap exists, ask: create a roadmap with the `roadmap` skill (Recommended) / keep it as one plan.

---

## 3. Write the plan

Save to `plans/YYYY-MM-DD-<slug>.md` (today's date, a short kebab-case slug) in the work folder ([paths](../handoff/references/paths.md)): the explore doc's when one was given, the roadmap's when a roadmap governs the work, else a new one. Never write into a product repo or commit AI-process artifacts to one.

Fill every section with specific content, or "N/A" with a reason. Implement will execute this plan, so each step needs enough detail to run without a follow-up question. Someone unfamiliar with the project should be able to follow it. Model names belong only in Orchestration, never as a stage requirement.

### Plan format

```markdown
# Plan: <descriptive title>

**Created:** <YYYY-MM-DD>
**Status:** Draft
Decision checks: 1
**Requirement:** <one-line summary of the requirement>

---

## Start here (cold start)

- **Goal and where this sits:** <the broader goal; initiative and phase if any>
- **Verified <YYYY-MM-DD HH:MM>:** <repo, branch, HEAD SHA, or "not a git repo"; any server, branch or DB the work reuses, with expiry>
- **Read first:** <paths and why; "this plan only" when it carries everything>
- **Next:** `/implement <this path>`
- No `/handoff` needed. cold-start pass <YYYY-MM-DD>

---

## Overview

### What this plan achieves

<2–3 sentences describing the end result>

### Why this matters

<Connect this change to project goals. How does it create value?>

---

## Carried from roadmap

<Only when a roadmap governs this phase; else omit. Roadmap path, then the details implement must not lose:>
<- This phase's slice of the definition of done, plus its must-have / can-wait split>
<- Locked decisions (by ID, e.g. D3) and guarantees that bind this phase, one line each>
<- Readiness facts used: current behaviour, gaps, approved approach, budget, owner decisions>
<- Follow-ups carried from earlier phases that this plan takes on, or explicitly defers>

---

## Current State

### Relevant existing structure

<Files, folders, or patterns that exist and relate to this change>

### Gaps or problems addressed

<What is missing, broken, or suboptimal that this plan fixes?>

---

## Proposed Changes

### Summary of changes

<High-level bullet list>

### New files to create

| File path | Purpose |
| --------- | ------- |

### Files to modify

| File path | Changes |
| --------- | ------- |

### Files to delete (if any)

<Files to remove and the reason>

---

## Design Decisions

### Key decisions made

1. **<Decision>**: <Rationale>

### Decisions made in chat

- <YYYY-MM-DD: each owner decision from the question rounds or later chat, or "None">

### Alternatives considered

<Other approaches and why they were rejected>

### Open questions (if any)

<Index only: "Step N: <question>". Each open decision sits inside the step it changes.>

---

## Step-by-Step Tasks

<Implementation runs these in the order given; only independent work may overlap.>

### Step 1: <task title>

<What to do, in detail: for a new file its full content specification, for a change the specific edits>

**Decision (open):** <only if this step has one: the question> — default: <recommended option>

**Actions:**

- <Specific action>

**Files affected:**

- `path/to/file.md`

<As many steps as needed, in order, including cross-reference updates and validation steps>

---

## Orchestration

**Reviewer:** <model ID and effort>
**Audit depth:** <Light | Full | ask after triage>

<Give these two fields once. An explicit exemption reads “Exempt <reason> by <source>”, with the actual reason and authority.>
<No other implementer named and nothing delegated: "Implementer: current session. Stance: <stated or Vibin>.">
<Otherwise the stance line, roster table, Readiness and context packets from create-plan's references/orchestration.md.>

---

## Connections & Dependencies

### Files that reference this area

### Updates needed for consistency

### Impact on existing workflows

---

## Verification scenarios (owner-approved)

Approval: approved YYYY-MM-DD in chat <reference>
<Only record actual approval. The 2–5 scenarios the owner approved, run the way a user would (`~/AGENTS.md` → Testing); number required checkboxes S1, S2 etc.:>

- [ ] S1: <what runs, the medium-to-hard case, and the artifact it leaves (screenshots, trace, script output)>

<Then mechanical checks, e.g.:>

- [ ] <"Cross-references updated and valid", "Project docs reflect the new structure">

<Name automated tests only when they fall under the Testing rule's allowed cases.>

---

## Success Criteria

1. <Specific, measurable criterion>

---

## Notes

<Additional context, future considerations, or related ideas>
```

---

## 4. Report and next step

1. If a roadmap governs the work, run the `roadmap` skill's Update step: set the phase row to Planned with the plan path, record the owner decisions from step 2 under Locked decisions, rewrite Resume here, and add a session-log line.
2. **Decision page:** with 4+ open decisions or a plan over ~15 KB, also build a Lavish decision page (`~/.agents/skills/explore-design/references/decision-page.md`); the Markdown plan stays the source of truth.
3. **Run the cold-start gate** (`~/.agents/skills/handoff/references/cold-start-gate.md`) on the plan as the last write, so a new session starts `/implement` from the paste line alone.
4. Report: a short summary, any open question that needs user input before implementation, the full plan path, and the next step explicitly (`/implement plans/YYYY-MM-DD-<slug>.md`).

If open questions block implementation, leave the status `Draft` and stop after reporting them. A plan that can run may stay `Draft` until implement starts, or use `Ready` when the user confirmed all decisions.

**Artifact chain:** explore or explore-design writes `plans/explore-YYYY-MM-DD-<slug>.md` → create-plan writes `plans/YYYY-MM-DD-<slug>.md` → implement reads the plan path.
