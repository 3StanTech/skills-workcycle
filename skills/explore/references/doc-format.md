# Explore docs: restatement, format and closing prompt

Used by explore and explore-design: the restatement in Stage 1, the rest in Stage 5. The doc is `plans/explore-YYYY-MM-DD-<slug>.md` in the work folder ([paths](../../handoff/references/paths.md)); never in a product repo, and never committed to one. Copy "Confirmed restatement" from the saved text; never rewrite it from memory.

## Restatement format

```markdown
## Your goals
1. <goal in the user's terms; what should be true afterwards>
2. ...

## The problem you're solving
<One paragraph from the affected person's point of view: what happens today, what that costs them, why now.>

## Done looks like
- <observable outcome>
- Outside check: <what, other than you or me, shows it is right> · Pass: <…> · Fail: <…>

## Not doing
- <explicit exclusions>

## What I'm assuming
- <claim> (evidence: <file, measurement or source>) | (guess, to be confirmed)

## Inputs I still need
- <links, numbers, assets, or owner answers only the user can supply>
```

The Outside check is [be-ambitious](../../be-ambitious/SKILL.md) question 4 for this idea: one line, not a test plan. create-plan turns it into a verification scenario.

Keep it short enough to check at a glance. Mark every claim as **evidence** or **guess**. The guesses are where corrections come from.

## Format

```markdown
# Explore: {Feature Name}

**Created:** YYYY-MM-DD
**Status:** Explored
**Origin:** {One-line description of the original idea}

---

## Start here (cold start)

- **Goal and where this sits:** {the broader goal; initiative and phase if any}
- **Verified YYYY-MM-DD HH:MM:** {repo, branch, HEAD SHA, or "not a git repo"}
- **Read first:** {paths and why; "this doc only" when it carries everything}
- **Next:** {the `/create-plan` command, or one per phase of the first wave when phases run together; never `/implement`, since an explore doc is not a plan}
- No `/handoff` needed. cold-start pass {YYYY-MM-DD}

---

## Confirmed restatement

{The restatement the user confirmed, verbatim: goals, problem, done looks like, not doing}

## Vision

{2–3 sentences on what this is and why it matters}

## Proposed Solution

### What It Does
{Clear description in plain English}

### How It Works
{Step-by-step user flow or interaction model}

### What It Produces
{Outputs, artifacts, changes}

## Scope

### Minimum Viable Version
{Smallest useful version, to build first}

### Full Vision
{Complete version with all features}

### Components

| Component | Description | Effort | Dependencies |
|-----------|-------------|--------|--------------|
| {name}    | {what it does} | S / M / L | {what it needs} |

### Out of Scope
{What this explicitly does NOT include, yet}

## Parallel work

{Stage 4's check: a table of phase pairs (same files? needs the other's result? verdict), the waves, the files each phase owns, what is shared one at a time, and where each next step runs. One phase: only where the next steps run}

## Technical Considerations

{APIs, credentials, external services, data changes, scheduling, cost estimates}

## Design decisions (explore-design only)

{Directions, chosen medium, approved mock file(s), mocks folder, gate decisions}

## Open questions for the owner

{Unconfirmed content or facts only the user or their client can answer, or "None"}

## Connections

{How this relates to other workspace systems}

## Implementer roster

{Verbatim implementer/tier/stance the user named, or "None named"}

## Next Steps

{Recommended path, plus the ready-to-paste prompt}

## Discovery Notes

{Key decisions, alternatives considered, user preferences, assumptions still standing}

### Decisions made in chat

- {YYYY-MM-DD: each decision the owner made in chat during or after the stages, or "None"}
```

With 4+ open decisions or a doc over ~15 KB, also build a decision page (`~/.agents/skills/explore-design/references/decision-page.md`).

## Roadmap chosen in Stage 4

Create it now, in the same turn: keep the explore doc in its work folder (without a workcycle root, move it to `<handoffs-root>/roadmap-<slug>/plans/`) and run the `roadmap` skill's Create from it. The owner's Stage 4 answer is the approval Create asks for, so do not ask again, and never hand the owner a `/roadmap` command to paste. Take the recommended `/end` milestones and the slug unless the owner said otherwise, and say which you took. The explore doc's Next line then names `/create-plan <doc> Phase N only` for each phase of the first wave (only Phase 1 when nothing runs beside it).

## Ready-to-paste prompt

End with the exact next prompt in a code block (one block per thread when the user chose to run phases in parallel), **trimmed to what the doc does not already say**:

- Always: the command and the explore doc path, plus the output plan path if it matters.
- Only if needed: which components or phases are in this round (when the doc lists more), decisions made after the doc was written, and any gate the user wants that the doc doesn't define.
- A last line `implement using <model-id> <effort> <chillin|vibin|tweakin>` for the user to fill in, or the roster they already named, verbatim. Never pre-fill a tier: a filled value counts as the user naming it. It is the roster create-plan records in Orchestration, not a go to implement.
- Directly under the code block, print a short **roster guide**: (a) the model IDs and efforts available on this machine, from `python3 ~/.agents/skills/stance/scripts/route.py menu` (active families only, per `~/.agents/skills/headless/data/families.json`); without the orchestration bundle say "the session implements itself (Chillin)" instead; (b) one line per stance: chillin = the session works alone (one helper at most, for an independent review, a missing capability or an audit effort bump; none when you rule out delegation), vibin = up to 3 agents and subagents combined, tweakin = one agent or subagent per independent task; (c) "Delete the last line to be asked."
- Never repeat constraints, links, headlines, or rules already recorded in the doc or the project's instruction files. The next agent reads those itself.

Good: `/create-plan plans/explore-2026-09-29-bakery-redesign.md, production rebuild from mock-b.html only.` then, on its own line, `implement using <model-id> medium vibin` (shape only; the user fills the model).
Too long: re-listing the doc's constraints, links, and component steps inside the prompt.
