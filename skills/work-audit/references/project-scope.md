# Project scope: a whole site, app or repo

Read this for `/work-audit project <path>`. The other scopes check one piece of work. This one makes the whole project healthy first, older faults included, then has fresh auditors judge the result. The session that fixes never grades itself: on two sites (2026-12-29 and 30) the first pass overstated its own scores, caused new faults and missed older ones, and only the audit showed it. So Phase 0's sequential fallback and its "this session's own look" never apply here, at either depth: with no independent auditor to launch, leave the findings file Open and give the owner the paste line for a fresh session.

**`report`** runs steps 1 to 4 and writes only the findings file: no branch, edit, commit or push in the project, and no goes for them in step 1. Then it runs Phases 0 to 4 and 7 with the sweep and history as the brief (triage with `--files` on the project's tracked files). What step 5 would fix, and missing checks, go into `## Fix queue`; pause cases are asked as usual.

**`fix`** on that file first asks the goes the report left out, then takes a branch and records `<base>` and the dirty files as in step 2. It re-checks the queue and continues at step 5, not Phase 5.

## Step 1: Ask once

One question round, before any work, with only what the request leaves open:

- **Goes:** the branch, its commits and pushes, the pull request, the merge, the deployment, any sign-in or paid run.
- **Numbers to hold:** a public website gets the [one-second rule](../../implement/references/ui-build/performance.md#load-time-one-second) without asking; an app uses the number in its plan, else asks for one here; anything else has one only if the owner gives it.
- **Auditor,** and the owner of any file the project reserves for someone.

Depth is asked later, after triage, as in any audit.

## Step 2: Baseline

Work on a branch, and open the [findings file](../SKILL.md#findings-file) now: each step below writes into it, so it is the resume point. Record the branch, its starting commit (`<base>`) and any files already dirty, which are not ours.

Run every check the project has and record the result, then measure each number under its stated conditions. A check that is red or flaky before you start is the first fault on the list.

## Step 3: Sweep

- **Every page or entry point,** at phone, tablet, desktop and wide size: by mouse, touch and keyboard; with reduced motion; with scripts, pictures or data late, blocked or missing; with empty, wrong and odd input. For a tool or service: every command, endpoint and job, with the same failure cases.
- **Never on production:** anything that writes, sends, charges or deletes, and every failure case, runs on a local or test copy with test data. The live version is only looked at. What cannot be shown safely goes to `## Unproven`.
- **By eye:** look at every page once at each size. Measurements miss a cropped face or an off-centre headline.
- **Every line of the project's documents,** settings comments and code comments, against the code.
- **Old unknowns:** every failure carried as a known watch item gets its cause traced.

Score each fault as in Phase 3 and check whether `<base>` or the live version already has it, so its origin (ours or older) is known.

## Step 4: History

List every past breakage from the gate log, changelog, audits, incident notes and Git history: `<id> · what broke · where it was fixed · the simplest check that would have caught it`. Leave out breakages of things the project no longer has, and say how many.

## Step 5: Fix and guard

- Fix each fault scoring 5 or more at its cause, older ones too: the request already asked for them. The two pause cases (destructive, ambiguous) still go to the owner. The rest is filed. In `fix` mode, fix the whole re-checked queue instead, whatever the scores, missing checks included.
- Each fix leaves a [regression guard](../../implement/references/verification.md#allowed-automated-tests), simplest layer first.
- Correct the document lines found in the sweep.

## Step 6: Replay the past

Put each past breakage back into a copy, one at a time, and run the checks under the [negative control](../../implement/references/verification.md#negative-controls) rules: each case names the answer that counts, and the unchanged copy passes in the same run. Extend the checks and repeat until **90 percent or more** are caught, with a reason written beside each one missed (it needs an eye, a real phone, another browser). When no simple check can add more and it is still under 90, the owner decides whether that is enough. Report caught, total and left out.

Then commit only the pass on its branch, push it, and run the checks on the project's CI for that exact commit: a slower machine exposes both impatient checks and real faults. Fix and repeat until it is green. Without the go to push, or without CI, say so in Checks and never as a pass.

## Step 7: Audit the pass

Run Phases 0 to 7 on `range <base>..<head>`, with the differences below. When the pass left nothing committed, the scope is its uncommitted edits, or the project's tracked files (`--files`) when it changed nothing: a clean result is judged too. In a cloud session, hand off here ([cloud sessions](cloud.md)).

- **Brief:** the owner's request word for word; a `### First pass` part with the faults fixed, the replay result and every number, each marked "claimed"; the breakage list, so an auditor can look for missing ones.
- **Judge files:** the checks were asked for, so they are `product` here.
- **Older faults:** those the Phase 3 auditors find scoring 5 or more, unless the owner declined them, join the fix pass without a question, security ones included, as if the owner had chosen them; the pause cases are still asked, and their Origin stays `pre-existing`. From the first re-check on, older ones are only filed, and Phase 7's one question asks about them. This keeps the audit from growing with every look.
- **Report:** what a visitor or user met before and no longer meets, each number before and after, the replay result, what was left and why.
