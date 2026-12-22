---
name: explore
description: >-
  Five-stage interactive discovery for a new feature, system, capability, or
  visual/UI direction; writes plans/explore-YYYY-MM-DD-<slug>.md. Trigger:
  /explore, $explore, "explore this idea", "let's discover". For durable,
  cross-session, cross-harness plan files (alongside Claude Code plan mode; is
  the plan mode in Codex/grok-build). Use when an idea still needs shaping
  before create-plan or implement. For UI, brand or image work, use
  explore-design.
---

# Explore

Interactive five-stage discovery that shapes an idea into a clear, well-scoped concept and writes an exploration doc.

## Purpose

Explore exists so the user and the agent **share one confirmed picture before anyone plans**:

1. **The goal:** what the user wants to be true afterwards, in their words.
2. **The problem:** what is wrong or missing today, for whom, and why it matters now.
3. **The finish line:** what "done" looks like, and what is deliberately out.
4. **The direction:** the chosen approach, with its trade-offs, costs, and risks known.

Explore succeeds when the user reads the restatement and says "yes, that's it", and when create-plan can start from the doc without asking discovery questions again. Every stage serves one of those four. Drop any step that doesn't.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption.

**Explain before re-asking.** When an answer signals uncertainty ("correct me if I'm wrong", "not sure", "which is better?", or several conflicting options picked), don't just re-ask. Give a short side-by-side table of the options (what each is like in practice, its cost, when it is the right choice), then a recommendation with the reason, and ask again.

**Read free text inside answers.** When the user types their own answer instead of picking an option, treat it as the real answer even if it contradicts the options. Act on what it says, including requests for clarification.

**Input:** The idea or arguments describing the feature, system, capability, or design change to explore.

**Tone:** plain English, no unexplained jargon.

Do **not** run all stages autonomously. Present findings at each stage, ask decision-point questions, and wait for responses before proceeding. The only exception is an explicit opt-out in the request ("no questions", "just plan it"). Then compress the stages, write the doc, and list every assumption you made under Discovery Notes.

**Plan-only.** Explore never edits product source. It does not launch implementer delegates or build mocks. If the request names an implementer ("implement using <model> <effort> <tweakin|vibin|chillin>", "orchestrate to …"), record it verbatim under **Implementer roster** in the doc, so create-plan can build the Orchestration section. Naming an implementer does not start any work.

---

## 1. Discovery: understand the vision

**Goal:** Reach a restatement the user confirms.

0. **Visual idea?** If the idea is a visual design, UI, brand or image request, ask: switch to `/explore-design` (Recommended) / stay in explore. On switch, follow `~/.agents/skills/explore-design/SKILL.md` from its Stage 1.
1. Read the idea or arguments provided.
2. Read the workspace context relevant to it:
   - Project instruction files (`CLAUDE.md`, `master.md`, or equivalent) for structure and existing systems.
   - Context files those docs point at that relate to this idea.
   - Existing scripts, commands, skills, or tools that touch the same area.
3. **Thin brief?** If the request is a few words or names only a topic ("/explore the dashboard"), do the context sweep below before asking anything.
4. **Show the current state** when the idea changes something that already exists. Look at it the way a user would: run it, open it, or render it. Report measured facts rather than impressions (for UI, explore-design measures at phone and desktop width).
5. Summarize your understanding of the idea in 2–3 sentences.
6. Ask 2–4 clarifying questions. Use decision-point questions where options exist and free text in chat when the question is open-ended. Ask only what would change the direction:
   - What problem does this solve? (What is painful or slow right now?)
   - Who uses this, and when? (The user personally? Their clients' customers? A team? Something automatic?)
   - What does "done" look like?
   - What is explicitly out of scope?
7. **Restate.** After the answers, write the restatement ([format](references/doc-format.md#restatement-format)) and ask whether it matches. Options: "Matches", "Mostly, with corrections", "Off". If it isn't a clean match, revise it and ask again. Do not move to Stage 2 until the user confirms. On confirmation, write the draft explore doc at its final path (`plans/explore-YYYY-MM-DD-<slug>.md`, `**Status:** Draft`) holding the title, Origin, a minimal Start here (Next: `resume from <this doc>`, Stage 2) and `## Confirmed restatement` **verbatim**, with the user's corrections in their words, dated; then run the cold-start gate on it. Stage 5 fills the rest and sets `Status: Explored`.

**STOP** and wait at step 6 and at step 7.

### Thin-brief context sweep

When the request carries little context, gather what the workspace already knows. That way, your questions offer real choices instead of blank prompts:

- `master.md` status for the project, any open roadmap or handoff, and due reminders.
- Recent work: git log and status, recently changed files, and the latest session or plan that touched the area.
- The thing itself: open, run, or render it.

Then make the first question **"Which of these is closest to what you're after?"**, with 2–3 concrete readings of the request drawn from the sweep. Follow with "What made you think of this now?" The trigger usually reveals the real problem. A wrong guess the user corrects beats a blank question they have to answer from scratch. Never act on a guess until it has been confirmed.

**Drift check.** If a later answer changes a goal, the audience, or the finish line, update the restatement, rewrite it in the draft doc, and show what changed. Don't just carry on.

---

## 2. Research: explore what is possible

**Goal:** Understand what exists, what is possible, and what constraints apply.

1. Search the workspace for relevant existing systems, commands, scripts, skills, or patterns. Earlier projects with the same shape are often the best precedent.
2. If the idea involves external tools or APIs:
   - Check whether the workspace already has credentials configured (`.env` or `.env.example`).
   - Research candidate services. Search the web via WebSearch or the harness's equivalent; if none is available, say so rather than guessing.
   - Note what is free and what is paid.
3. If the idea needs a feature the workspace has not built before, find two or three open-source projects that solve it, compare their approaches (data model, edge cases, what they chose not to do) and say which one the plan should follow, with licences noted. Reading, not copying.
4. If the idea touches data, inspect the workspace database (if one exists) for the data available.
5. **Expert lens:** name the field, then answer [be-ambitious](../be-ambitious/SKILL.md) questions 1–3 for it (what a top professional would do, the rawest material, the methods and tools) and fold what they change into the findings. Same goal and scope: drop anything that makes the job bigger rather than better.
6. Present findings:
   - **What already exists** that is relevant (do not rebuild what is there).
   - **What options are available**, with pros and cons for each.
   - **Constraints or dependencies** found.
   - **Rough complexity:** Simple (an afternoon) / Medium (a focused session) / Large (multi-session).

**STOP** and wait for input on which direction to take before proceeding.

---

## 3. Shape: define the feature

**Goal:** Converge on a clear feature definition.

1. From discovery, research, and the user's input, define:
   - **What it does:** a plain-English description.
   - **How it works:** the step-by-step user flow or interaction model.
   - **What it produces:** outputs, artifacts, or changes.
   - **How it connects:** its relationship to existing workspace systems.
2. Tie each part to a confirmed goal. A part that serves no goal is scope creep: flag it or drop it.
3. If there are meaningful design choices, present 2–3 options with trade-offs and a clear recommendation (as a decision-point question).
4. Flag anything risky, complex, or uncertain honestly. That includes content the user's sources don't confirm, which belongs on an owner-question list rather than being invented.

**STOP** and wait for confirmation or adjustments before proceeding.

---

## 4. Scope: break it down

**Goal:** Turn the shaped concept into a scoped breakdown with a clear build path.

1. Break the feature into logical components or phases.
2. For each component, note:
   - What it involves (in plain terms).
   - Dependencies.
   - Rough effort: Small / Medium / Large.
3. If it's large, recommend phasing:
   - **Start here:** the minimum viable version.
   - **Then add:** the nice-to-haves.
   - **Later:** the full vision.
4. Separate core (must have) from extras (can wait).
5. **Roadmap.** Whenever the build needs 2 or more phases that each need their own plan, ask in this same review: create a roadmap with the `roadmap` skill (Recommended) / keep one plan. Raise it yourself every time it applies; never wait for the owner to mention it.
6. **Parallel check** (2 or more phases). For each pair of phases, answer four questions:
   - Does one need the other's result?
   - Do they edit the same files or folder? Different folders of one repo count as separate when each phase works in its own Git worktree.
   - Do they share something only one can use at a time: an installed app, a live site, a review window, a test database, merges to one branch? Sharing that only needs taking turns does not block; name it and say who goes first.
   - Is there usage left for both at once?

   Pairs with no blocker run together; for the rest, say which phase waits and for what. Write the pairs, the waves, the files each phase owns and what is shared one at a time under `## Parallel work`.
7. **Where the next steps run** (every scope, one phase included). Look at the work ahead (planning, design, research, building, auditing) and recommend how to run it most efficiently: this one session, or separate parallel threads or sessions. For each thread say what it does, where it runs (this machine, a local Claude Project thread, or a cloud thread for research and small pull requests) and its paste line. Another machine or the cloud reads the doc only once it is published ([gate](../handoff/references/cold-start-gate.md) step 8): when publishing is deferred here, say that the thread waits for it. Say in one line what parallel saves and what it costs (shared usage limits, extra merges). Recommend one session when nothing truly runs apart. The user chooses in this same review; never start the threads yourself.

**STOP** and present the breakdown for review, with the parallel check and the recommendation in it.

---

## 5. Output: write the exploration doc

**Goal:** Capture everything in a structured document ready for `create-plan`.

1. Complete the draft doc Stage 1 wrote (or create it, with today's date and a short kebab-case slug, when Stage 1 was skipped), in the format and with the roadmap step of [doc format](references/doc-format.md). Keep its "Confirmed restatement" as saved.
2. **Run the cold-start gate** (`~/.agents/skills/handoff/references/cold-start-gate.md`) on the doc as the last write, including its "When create-plan is next" section, so a new session can start create-plan from the paste line alone.
3. Report the file path and end with the [ready-to-paste prompt](references/doc-format.md#ready-to-paste-prompt) for `/create-plan`. That is the only next step: explore never recommends `/implement`, however well-defined the idea, because an explore doc is not a plan and implementing from it skips the plan the owner approves.

---

## Guardrails

- **Evidence over impression:** mark guesses as guesses, and measure what can be measured. Be honest about complexity.
- **Workspace-aware:** ground recommendations in what already exists; do not rebuild existing systems.
- **Not a plan:** the doc holds the what and the why; detailed implementation steps belong in create-plan.
- **Respect decisions:** once the user has chosen, move forward. Do not relitigate without a strong reason.
- **Never invent scope** the user did not confirm, or facts their sources do not support.
