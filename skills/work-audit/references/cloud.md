# Cloud sessions: the audit runs on the owner's machine

Read this when `CLAUDE_CODE_REMOTE=true` (a Claude Project's cloud threads included), or when a paste line written by such a session starts the audit here. The audit stage (audit, fixes, re-checks, report) never runs in a cloud session, so auditors use the CLIs and subscriptions signed in on the owner's machine. The first pass of a [`project` scope](project-scope.md) is build work and may run in the cloud; its audit is handed off like any other.

**In the cloud session**, instead of Phase 0:

1. Ask the owner for the go to commit and push the work branch: the machine sees cloud work only through the remote. Without the go, stop and say the audit cannot be handed off. The stage docs the audit reads (plan, roadmap, findings file) publish to the private workcycle root through cold-start gate step 8 (its standing go, or its own ask), never needing a second go.
2. Record each repo's pushed branch and full SHA, and write the paste line: `/work-audit <light|full> <scope>` naming the branch, the range and the plan path, plus the auditor tier when one is named. End it with "(cloud hand-off, <branch> at <SHA>)", which tells the receiving session to read this file.
3. Tell the owner how to start it on their machine: in a Claude Project, a thread on their computer in the repo's folder (**Work locally** in the **+** menu, or ask the project conversation to run that thread on their computer); outside a project, a local session in the repo. Then paste the line.
4. Stop. The work's state is "audit pending (local)", never complete.

**On the machine**, the receiving session pulls the workcycle root and maps the plan path ([paths → another host's paths](../../handoff/references/paths.md#another-hosts-paths)), fetches and checks out the branch and confirms HEAD matches the recorded SHA (a mismatch is reported in one line before anything runs), then runs the audit from Phase 0. Fixes, re-checks and any release happen there; a push still needs its go. After a clean audit, update the plan's status as [implement](../../implement/SKILL.md) §4 says.
