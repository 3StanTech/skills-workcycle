# Roadmap: Create and Close

## Create

When an explore doc or plan proposes 2 or more phases and no roadmap exists, ask: create a roadmap (Recommended) / keep using handoffs. The owner confirms. A yes given during explore or explore-design is that confirmation: those skills run Create themselves in the same turn, without asking again.

1. **Read the sources once:** the explore doc, any approved mock or design, the first plan if one exists, and the newest handoff for this work.
2. **Ask one decision-point round** for anything the sources do not settle: the `/end` milestones (when agents should *suggest* a fold; recommend after the middle phase and after the final phase), the slug, and any locked decision that is still ambiguous.
3. **Create the folder**, the roadmap's work folder (reuse the explore doc's work folder when it has one; [paths](../../handoff/references/paths.md)), with `ROADMAP.md`. Put the initiative's explore doc and phase plans in `plans/` there, implement run records in `runs/`, and mid-task handoffs in `handoffs/`. Owner-only secret files go in the secret folder (`handoff` §2 step 2), never beside the docs: a workcycle root may be a pushed repo.
4. **Fill the [template](template.md), distilling instead of copying.** Copy only what defines the goal: vision, definition of done, users, phase order, must-have / can-wait, out of scope, and locked UX decisions as one line each. For everything else, write the path to the source and say which section to open when. Fill the "Runs with" column, the phase order and the file-ownership decision from the explore doc's `## Parallel work`; when it has none, run explore's Stage 4 parallel check now. Resume here names one paste line per phase of the first wave.
5. **Point to it from `master.md`.** Add one line under `## Active roadmaps` (create the section if missing): `- <Initiative> (Active, Phase <N>): <path to ROADMAP.md>`. This is the only `master.md` edit this skill makes; everything else waits for `/end`.
6. **Supersede the handoffs.** Add this first line to every older handoff for this work: `> **Superseded for resuming:** read <path to ROADMAP.md> first. Kept as history.`
7. **Check it:** Update steps 7–8.

## Close

Run this after the final phase is Closed and its `/end` fold has run.

1. Replace the header's `Status:` line with `Status: Closed <date> · Final SHA <sha>` (never add a second Status line), and replace Resume here with `Initiative closed. Nothing to resume.` plus any Deferred owner reminders still open.
2. In `master.md`, change the roadmap's line under `## Active roadmaps` to `(Closed <date>)`. Remove it once the owner says it is not useful.
3. Keep the folder as history. Never delete it. With a workcycle root, offer moving it to `<handoffs-root>/_archive/` only when it is eligible under `/end` step 11; move on the owner's yes and fix the links into it as that step says.
4. **Cleanup offer:** check for new session artifacts with the [cleanup pass](../../end/references/cleanup-pass.md). A previous marker covers only items already reviewed.
