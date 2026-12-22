# Orchestration section with a roster

Read this when the user named an implementer other than this session ("implement using <model> <effort> <stance>", "orchestrate to …") or tasks will be delegated. It fills the plan's Orchestration section so `/implement` can run it without re-planning. Follow `~/.agents/skills/stance/SKILL.md` for stance defaults, routes and splitting.

**Tiers.** Each row's tier is the one the owner named (source `named`) or the approved roster's (source `roster`); a task with neither is asked in the plan's question round (offer `route.py menu`). Classify each task's type, then resolve each row with
`python3 ~/.agents/skills/stance/scripts/route.py resolve --task-type <t> --host <host the implementer will run on> --named M:E[:S]` (owner-named tier) or `--roster M:E[:S]` (roster tier), and copy its model, effort, speed, route and source. Use concrete model IDs (never aliases; the subagent alias is derived at launch); speed is `standard` unless the user said fast: then add `:fast`, since it can change the route. Escalation is "ask owner" (asked at the second failure, never pre-set); fallback is the owner's or none. The planner may propose a cheaper tier for mechanical tasks; the user approves it with the plan.

## Add under the plan's Reviewer and Audit depth fields

```markdown
**Stance:** <tweakin | vibin | chillin> — **Integration owner:** <who merges parallel work>

| Wave | Task (step #) | Task type | Model ID | Effort | Speed | Route | Source | Lane | Owned files | Depends on | Allowed checks | Smoke test | Fallback | Escalation | Delegation budget | Reviewer |
| ---- | ------------- | --------- | -------- | ------ | ----- | ----- | ------ | ---- | ----------- | ---------- | -------------- | ---------- | -------- | ---------- | ------------- | -------- |
| 1 | Step 1 | <mechanical/standard/hard/review/network> | <e.g. claude-sonnet-5-6> | <high> | standard | <subagent / native:codex / headless:claude / headless:codex / headless:grok> | <named/roster> | <A/B/C> | <paths> | — | <headless:claude lane B: permission rules passed as `--allow-tools`, e.g. `Bash(npx vitest run:*)`; otherwise —> | <command, or none> | <tier/route, or none> | ask owner | <combined agents and subagents, or one-line reason for fewer than the stance default> | See Reviewer above |

**Readiness** (checked at plan time; fix or ask before marking the plan Ready):
- [ ] `python3 ~/.agents/skills/stance/scripts/route.py validate` exits 0 (catalogs parse; every family in `families.json` is known)
- [ ] Every wave's context packet passes `python3 ~/.agents/skills/stance/scripts/packet-check.py <packet>`
- [ ] Network-dependent tasks have a smoke test and a fallback (`~/.agents/skills/stance/references/capabilities.md` §4)
- [ ] The needed wrappers are present; `claude --version` is recorded (fast-mode headless needs the catalog's `fast_min_cli`)

**Context packet per wave:** <for each wave, the shared brief from `~/.agents/skills/stance/templates/context-packet.md`: goal, task type, owned files, contracts, binding rules, smoke test, fallback, runnable acceptance, report footer>
```

Refer to Reviewer in rows rather than repeating the tier. Label manager, planned route and task state per stance §3. For an explicit exemption use “Exempt reason by source” with the actual reason and authority.

**Rules:** tasks in one wave never share owned files; a task depends only on earlier waves; browser work stays with the dispatcher; the named implementer owns ordinary repairs.
