---
name: end
description: Project-context auto-update (the \end protocol). Fold the current session's decisions, findings, and status changes into the owning project's master.md, then run any local extra close steps. Use when the user types /end or \end, or says "run the end protocol".
---

# `\end` — project context auto-update

Keep one consistent, up-to-date context file per project so every new chat starts aligned. Run only when the user requests the end protocol.

## 1. Resolve the project scope

Find the owning project: the nearest directory at-or-above the session's working files that contains a `master.md`. If `~/.agents/local/workcycle.md` exists, read it first: its projects root and project rules (for example a fixed target for one kind of work) win over this search. If no `master.md` exists for a genuine project yet, create one (sections: Overview · Key decisions · Current status · File index) with a sibling `CHANGELOG.md` when dated history is useful. Seed Overview and File index with a cheap survey, not a deep scan: `README*`, `CLAUDE.md`/`AGENTS.md`, the package manifest, the top-level listing (5–15 load-bearing paths), and `git log --oneline -10`. Never invent goals, clients or stack details the survey and session did not show. Keep process content outside Git or locally ignored; do not create a tracked process file. If the session spans multiple projects, run the fold once per project, each strictly scoped. When a roadmap governs the work and lists `/end targets`, fold exactly those (one scoped fold each, skipping rows marked none); this overrides the nearest-`master.md` search and local fixed-target rules for that work.

**Two files per project, since 2026-07-30:** `master.md` is **current state only**; session history lives in a sibling `CHANGELOG.md`. Read `master.md` always; read `CHANGELOG.md` only when you need history.

## 2. Fold the session into master.md

1. Read the existing `master.md` in full first. **Gate log:** when `~/.agents/local/workcycle.md` has a `## Context upkeep` section, also read the project's `gate-log.md` (beside `master.md`) from its last `fold` row on; those rows are session content for the steps below (and for the governing `ROADMAP.md` and any stale README Start here), and once folded you append the fold row that section describes.
2. Fold every new decision, research finding, prospect/entity, status change, and deliverable **from this session that belongs to this project** into the relevant sections.
3. Add a dated entry at the **top** of `CHANGELOG.md` (newest first) — not in `master.md`.
4. Update the "Last updated" date and affected current-status sections. Update an Active pipeline table only if the project has one and the session changed it.
5. Overwrite `master.md` in place — same filename, same location, **never a second copy, dated variant, or root-level copy**. Convert relative dates to absolute.
6. **Keep `master.md` current-state only.** If a section has started reading as narrative history ("overhauled July 14…", "took several passes…"), compress it to the decision or constraint that still holds and push the story to `CHANGELOG.md`. A body section should tell a new session what is true now, not how it got that way. This is the discipline that keeps the file from doubling in size while saying the same thing.
7. **Check disk before writing.** If the file names a folder, template, or path, confirm it still exists — deleted folders and superseded SOPs are the most common way `master.md` goes quietly wrong.
8. **Scope rule:** content from other projects and general account/skills maintenance stays out. Session handoffs and initiative roadmaps live in the project's workcycle folder, outside every product repo (`handoff` skill → Paths), never in `master.md`; durable personal preferences require an explicit memory request. Do not edit Codex managed memories.
9. **Roadmaps.** Keep a `## Active roadmaps` pointer section in `master.md`: one line per initiative roadmap (`- <Initiative> (<Active | Closed date>, Phase <N>): <path to ROADMAP.md>`). When the session's work belongs to a roadmap, fold only what it marks as shipped, closed or decided since the last fold (phase outcomes with SHAs, decisions that still hold, carried follow-ups); never copy the roadmap into `master.md`. Step 4 runs the roadmap Update with the fold date so it prunes the folded session-log lines.

10. **Reminders.** Read `master.md` `## Reminders` (and the active roadmap's `## Deferred owner reminders`, if a roadmap governs the work). Any reminder whose `when:` is `next close`, a passed date, or an already-shown `next session` is due: list it in the report under **Reminders**, record `Reminded: <text>` in the CHANGELOG entry, and delete its line (`remind` skill, step 5).

11. **Finished work and closed audit files.** With a workcycle root (`handoff` skill → Paths): offer moving each eligible work folder to `<handoffs-root>/_archive/`. A work folder is **eligible** only when all three hold: every findings file in it has `Status: Closed`; every handoff in it has `Status: Done` or is superseded; and the work is finished, meaning its `ROADMAP.md` is Closed when a roadmap governs the folder (an Implemented phase plan inside an open roadmap does not qualify), otherwise its plan is Implemented, or, when its `plans/` holds nothing (a standalone audit, a handoff nothing owns), it holds at least one findings file or handoff. This is the only statement of the rule; roadmap Close and handoff Paths point here. Move only on the owner's yes and never delete; then fix every link that pointed into the moved folder: the `master.md` lines and any doc under `<handoffs-root>` (the archive included) that names a path inside it, such as `Previous handoff:`, `> **Superseded:**` and `In-flight handoff:` lines, Resume here and Start here (find them with `grep -rlF '<folder name>' <handoffs-root>`). List the moves under **Archived work**. Without one: in `<handoffs-root>/audits/` (`<handoffs-root>` as in the `handoff` skill), move each `*.md` whose `Status: Closed` line is present and whose `## Open items` section is empty or says none into `<handoffs-root>/audits/archive/` (create it if missing; never delete; if a file of that name already exists there, append `-2`, `-3`, … before `.md` instead of overwriting), then fix every link to each moved file as above, pointing it at its actual destination name, suffix included (find them with `grep -rlF '<file name>' <handoffs-root>`). Leave every other file. List the moved paths in the report under **Archived audits**.

## 3. Local extra steps

If `~/.agents/local/workcycle.md` lists steps under `/end extra steps`, run them exactly as written (each says which projects it applies to). Skip this section when the file or the section is absent.

## 4. Close checks (no git operations)

1. **Roadmap.** When a roadmap governs the session's work, run the `roadmap` skill's Update step, passing the fold date.
2. **In-flight work.** If the session stopped mid-task and no resumable file captures it (a plan's Start here, the roadmap's Resume here, or a handoff), rewrite that plan's Start here, or write a handoff with the `handoff` skill. Follow `~/AGENTS.md` → Resumable outputs.
3. **Design corrections.** When the session held corrections to a UI's look or motion, run `learn-taste` per the [motion skill map](../implement/references/ui-build/motion.md#skill-map): it proposes rules and writes only what the owner approves. If it is not installed, list the corrections as candidate rules in the report and say so.
4. **Cleanup offer.** Check for new session artifacts with the [cleanup pass](references/cleanup-pass.md). Include any updated marker in the scoped publish. Earlier decisions cover only the artifacts already reviewed.
5. **Uncommitted files.** For each repo the session touched, report `N uncommitted files in <repo>` from `git status --porcelain=v1 -z --untracked-files=all` (count a rename once, including in the legacy manual flow). For a marked plan run roadmap/scripts/doc_check.py --closeout --repo REPO PLAN for each repo.
   Reconcile initial status, owned paths, checks and open tasks even without a marked plan.
   Explain each group by purpose, evidence of ownership, and next action (unfinished, deferred, unrelated or unknown).
   Flag unexplained changes. A clean tree cannot prove completion.
   Never stage, commit or push, with one exception: with a workcycle root that is a git repo, publish exactly what `/end` changed through the cold-start gate's step 8: `publish_workcycle.py --stage end <each folded context file, gate-log.md included> <each archived work folder's old and new path> <each file whose links step 11 repaired>`, never the whole project workcycle folder (another session's work may sit in it). Name only files whose resolved path (symlinks followed) is inside the workcycle root: context files kept elsewhere (a `master.md` and `gate-log.md` excluded in a repo) stay local, and naming one makes the script refuse the whole publish. When nothing `/end` changed is inside the root, run `publish_workcycle.py --stage end` with no paths: it publishes only what earlier stages deferred. It asks the owner unless `workcycle.md` grants a standing go. With a `publish at:` setting the script also carries every path earlier stages deferred (one commit); report them.

## 5. Report

Reply with a short summary of exactly what changed since the last version — including anything found-but-not-fixed, listed as open items — then any due **Reminders**, **Archived work** and **Archived audits**, the **Cleanup** result (what was removed and kept, declined, or skipped because nothing new was found), the in-flight result (what captures unfinished work, or that none was in flight), and the `N uncommitted files in <repo>` lines.
