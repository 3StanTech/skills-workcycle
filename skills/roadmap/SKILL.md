---
name: roadmap
description: >-
  Create and maintain one living ROADMAP.md per multi-phase initiative so every
  session reads one file instead of re-scanning handoffs, plans and transcripts.
  Trigger: /roadmap, "start a roadmap", "update the roadmap", "resume the
  roadmap", "what's left", "close the roadmap", or explore/create-plan proposing
  2+ phases. Use for work with 2+ phases, each with its own plan. Not for
  single-phase or session-transfer work (use handoff).
---

# Roadmap

Keep one living document per multi-phase initiative that every session reads first and updates last, so it replaces per-session handoffs.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption.

**Terms.** An *initiative* is one body of work with a single explore doc and a definition of done. A *phase* is a slice of it that ships on its own: it gets its own plan (`create-plan`) and implementation, ends in a live check, and may take several sessions. A project can run several initiatives, so it can have several roadmaps. `master.md` stays the single project-wide state file and only points at roadmaps.

**Templates:** `references/template.md` (the roadmap). **Checker:** `scripts/doc_check.py` (every stage-doc kind: explore, plan, mocks, findings, roadmap, handoff). **Gate:** `~/.agents/skills/handoff/references/cold-start-gate.md`.

---

## 1. Resolve the roadmap

Find the roadmap in this order (first match wins):

1. A path the user gave.
2. The project `master.md` section `## Active roadmaps` (one line per roadmap).
3. `<handoffs-root>/*/ROADMAP.md` (with a workcycle root) or `<handoffs-root>/roadmap-*/ROADMAP.md` whose header says `Status: Active`.

`<handoffs-root>`, the workcycle folder and work folders are defined once in [paths](../handoff/references/paths.md). A roadmap's folder is its work folder: `<handoffs-root>/<YYYY-MM-DD>-<slug>/` with a workcycle root, `<handoffs-root>/roadmap-<slug>/` without one.

If several active roadmaps match and the user did not name one, ask a decision-point question. If none exists and the trigger was not "start a roadmap", say so and offer step 3.

## 2. Pick the mode

| Trigger | Mode |
|---|---|
| "start a roadmap", explore or a plan proposes 2+ phases | Create (step 3) |
| session start, "resume the roadmap" | Resume (step 4) |
| a work chunk ended, a plan was written, a phase shipped, the owner decided something | Update (step 5) |
| "what's left?", "status" | Status (step 6) |
| the final phase closed and its `/end` fold ran | Close (step 7) |
| "check the roadmap" | Run the checker only (step 5, item 7) |

**Bare `/roadmap` (no words after it) picks the mode itself.** Decide from the state, in this order, and say which mode you chose in one line:

1. No roadmap governs the work → offer **Create** if the work has 2 or more proposed phases; otherwise say a handoff fits better.
2. The roadmap is `Closed` → **Status** ("closed on <date>; nothing to resume").
3. Its final phase is Closed and the last `/end` fold is newer than that close → offer **Close**.
4. This session has not read the roadmap yet → **Resume**.
5. Work happened this session since the last update → **Update**, then a two-line **Status**.
6. Otherwise → **Status**.

Only the chained Update then Status runs two modes in one invocation. Create and Close always ask first.

## 3. Create

Follow [create and close](references/create-and-close.md). When an explore doc or plan proposes 2 or more phases and no roadmap exists, offer it: create a roadmap (Recommended) / keep using handoffs. The owner confirms; a yes given during explore or explore-design already counts.

## 4. Resume (session start)

The roadmap is the whole reading budget. That is how this skill saves tokens.

**Phases running together:** steps 1, 4 and 6 act only on the phase you were given (none: ask). A sibling's interrupted stop or drift gets one agenda line, never a fix.

1. **Read `ROADMAP.md` fully.** It is capped at 16 KB. Then read the `Interrupted` block, if any, of the doc Resume here points to and of any `In-flight handoff:`, and run its `Unverified (urgent stop)` steps before anything else (`handoff` §4).
2. **Do not open** older handoffs, `CHANGELOG.md`, closed plans, run logs or old transcripts unless Resume here or the current task points at one. Open a source doc (explore, mock) only at the section the current phase touches.
3. **Verify cheaply:** run `python3 ~/.agents/skills/roadmap/scripts/doc_check.py --text --repo <project repo> <ROADMAP.md>`, plus targeted checks for claims you will act on: test-branch expiry dates, deployed SHA, a running server. Never scan the codebase to rebuild context.
4. **Correct drift before acting.** If git or the checker contradicts the doc (for example HEAD is newer than Last updated, or a plan says Implemented while its row says In progress), fix the roadmap first and tell the owner in one line.
5. **Show due reminders** from Deferred owner reminders (dates passed, or `next session`).
6. **Open with a short agenda:** at most six state lines (the current phase and its status, one line per drift fixed, one per due reminder, including due lines in `master.md` `## Reminders`), then a decision-point menu of 3 concrete next actions from Resume here, saying who acts and which approval each needs.

## 5. Update (end of a work chunk)

**Phases running together: these rules win over the steps below.** Besides shared lines (`Last updated`, decisions, follow-ups, log), each thread edits only its own phase row, phase notes, Resume here action (steps 1 and 8 mean that action) and `In-flight handoff:` line (one per phase, ending `(Phase N)`). On a sibling's text, steps 6 and 7 only report. It re-reads the file right before writing and takes the next free decision ID at that moment. Threads in separate clones (a cloud thread, a second machine) first pull the workcycle root with `git pull --ff-only`, then write and publish at once; if a sibling's push came first, save the file's whole local diff, take the remote file and reapply every unpublished line, a sibling's in your folder included. The thread that closes the last phase a waiting phase depends on writes that phase's readiness notes and its Resume here action; an earlier one only says what it still waits for.

Run this whenever a chunk of work ends, and always before the session ends. Do not wait for the owner to ask.

1. **Rewrite Resume here from scratch**, with 2 to 5 numbered actions. Never append to it. Set `In-flight handoff:` to `none`, or to a path (see the handoff note below).
2. **Bump `Last updated`** with today's date and one line on what changed.
3. **Record new owner decisions** in Locked decisions immediately, with the next free ID (`D<n>`) and the date. Never renumber. When a decision changes, keep the old line, append `(superseded by D<m>, <date>)`, and add the new one. A decision mentioned only in the session log will be lost.
4. **Update the phase.**
   - Plan written: set the row to Planned, add the plan path, and fold the plan's owner decisions into Locked decisions.
   - Work landed: add commits to the Current phase table and add evidence.
   - Phase shipped: set the row to Shipped. Show and then delete any `end of Phase <N>` reminders (`remind` skill). Once its live check passes, set it to Closed. Compact the phase into Closed phases (6 lines at most), move its leftovers to Follow-ups, **delete its readiness section**, and write readiness notes for the next phase. When the next stage is the next phase's create-plan, refresh the explore doc's Start here too, per the gate's "When create-plan is next" section.
5. **Add one session-log line at the top:** date, phase and mode, outcome, pointers.
6. **Stay within budget (16 KB).** If over: compact Closed phases further, and delete session-log lines already folded by `/end` (CHANGELOG.md now holds them).
7. **Run the checker**: `python3 ~/.agents/skills/roadmap/scripts/doc_check.py --text --repo <repo> <ROADMAP.md>`. Fix every ERROR. Fix each WARN or state why it stays.
8. **Run the cold-start gate** (`~/.agents/skills/handoff/references/cold-start-gate.md`) as the last write: Resume here's first action is the exact command to paste, chat decisions are in Locked decisions, no scratchpad path remains, and "cold-start pass <date>" goes on the `Last updated` line. When Resume here names `/create-plan`, apply the gate's "When create-plan is next" section to every doc that names it and run the checker with `--repo`. A new session then resumes from that line alone. Skip this step when the Update is already running inside `handoff`.

**Mid-task stop.** If the session ends in the middle of a task with detail that does not belong in the roadmap (a half-applied edit, a failing test being chased), write a handoff with the `handoff` skill into the roadmap's work folder (`handoffs/`) and set `In-flight handoff:` to its path. When the stop is urgent (a limit about to hit), use `/handoff now`: its `Interrupted` block is the first write, and the Update waits for the resume session. The next Update consumes it: set the line back to `none` and mark the handoff superseded.

**Phase hand-offs to other skills:**
- **Planning a phase:** run `create-plan`, fed by this roadmap, the phase's readiness notes and the explore doc sections they name. The plan carries a `Carried from roadmap` section that cites the binding decisions by ID, and is saved in the roadmap's work folder (`plans/`). Ask for the implementer roster (model, effort, stance) and for test-infrastructure permission every phase, even when the previous phase's answer seems obvious.
- **Implementing:** `implement` reads Resume here, Locked decisions and Guarantees, then runs this Update at close.
- **Milestones:** the header's `/end` milestones say when an agent should **suggest** `/end` on its own. An `/end` the owner runs always folds, at any point. After any fold, prune the folded session-log lines and add "(folded into master.md <date>)" to the latest one.

## 6. Status ("what's left?")

Answer from the roadmap alone, in chat, in two parts:

- **(a) To finish the current phase:** the owner's tasks first (approvals, live checks, files to prepare), then the agent's.
- **(b) Before the next plan:** readiness gaps, owner decisions still open, test material to prepare, infrastructure expiring soon.

Add one line for any Deferred owner reminder whose trigger has arrived. Do not open other files unless the owner asks for detail.

## 7. Close

After the final phase is Closed and its `/end` fold has run, follow [create and close](references/create-and-close.md#close).

---

## Guardrails

- **Never store secrets.** Point to owner-only files by path. A checker ERROR blocks the write from counting as done.
- **Never commit the roadmap or its process files to a product repo or publish them anywhere public,** and never put AI attribution in it or in anything it feeds. Pushing them to the private workcycle root through the cold-start gate's step 8 is the one exception.
- **Resume here never disagrees with the phase table.**
- **Never copy whole source docs into it.** Distil the goal-defining parts; link the rest.
- **Never change a Locked decision without the owner.** Supersede it with a new ID; never edit or renumber it in place.
- **Never invent status.** Shipped means a SHA is live; Closed means its live check passed.
- **Never run `/end` on your own initiative** between milestones. The owner's `/end` always folds.
- One `ROADMAP.md` per initiative, overwritten in place, never a dated copy. A Closed doc is history; the checker stops enforcing size and compaction.
