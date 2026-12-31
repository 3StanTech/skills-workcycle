# skills-workcycle

The build cycle as agent skills: explore an idea, plan it, implement it, audit the result, and close the session so the next one starts warm. Works with Claude Code, Codex and Grok through the shared `~/.agents/skills` folder.

## Contents

| Skill | Role |
| ----- | ---- |
| `explore` | Five-stage interactive discovery for a new feature, system or capability |
| `explore-design` | Turn a UI, brand or image idea into an approved mock and a cold-start explore doc; an optional background step with a worked galaxy recipe; a live viewer template for picks, with its own sandbox test |
| `landing-page` | Plan and build one conversion-focused page: intake, page plan, approval, one direction, build on the shared floor, launch checklist; also explore-design's page-plan step |
| `be-ambitious` | Rewrite a task into a deeper, not bigger, version; feeds explore's expert lens and outside check |
| `create-plan` | Write a detailed, plan-only implementation plan before coding |
| `implement` | Execute a clear, authorized plan, verify it and report |
| `work-audit` | Audit that auto-fixes clear issues before commit, Light or Full depth; `project` scope sweeps, fixes and guards a whole site or app first |
| `handoff` | Pause mid-task or stop urgently, resumable on any host; owns the cold-start gate every stage doc passes |
| `roadmap` | One living `ROADMAP.md` per multi-phase initiative |
| `remind` | Park a reminder in an existing project file so it resurfaces later |
| `end` | Fold the session's decisions into the owning project's `master.md` |
| `lavish` | Open agent-written HTML in Lavish Editor for annotation (manual: `/lavish`; explore-design opens it itself) |

`/prime` was retired in 2026-11: the SessionStart hook surfaces open work and a roadmap's Resume here says what is next. Stage docs now say "No `/handoff` needed"; `doc_check.py` still accepts the old "No `/prime` or `/handoff` needed".

Hooks (`hooks/`) and `scripts/wait-ci-deploy.sh` (bounded wait for CI and deploy after a push) ship with it.

## Setup

### 1. Prerequisites

- Python 3 and git.
- Node.js, for `lavish`, `explore-design` and create-plan decision pages (they run the pinned `npx -y lavish-axi@0.1.97`, which downloads on first use). The live viewer's sandbox test and the galaxy measuring tool need Node 22+ and Chrome.
- Optional: `gh` (and `jq` for the Netlify check) for `scripts/wait-ci-deploy.sh`.
- Optional: eleven of [Emil Kowalski's skills](https://github.com/emilkowalski/skills), listed in `skills/implement/references/ui-build/motion.md`; the stage skills call them at their moments. Without them the house rules in that file apply. Install line in `skills/explore-design/references/sources.md`.
- Optional: [`skills-orchestration`](https://github.com/3StanTech/skills-orchestration) for agents, model routing and headless Claude/Codex/Grok workers. Without it, `implement` runs single-agent in your session.

### 2. Install

```sh
git clone https://github.com/3StanTech/skills-workcycle.git ~/.agents/bundles/skills-workcycle
~/.agents/bundles/skills-workcycle/install.sh
~/.agents/bundles/skills-workcycle/install.sh --check
```

`install.sh` symlinks each skill into `~/.agents/skills` (read natively by Codex and Grok) and into the skills folder of every installed host (`~/.claude/skills` for Claude Code, `~/.hermes/skills`, `~/.pi/agent/skills`; created when the host is installed but has no skills folder yet). Hooks go to `~/.agents/hooks`, scripts to `~/.agents/scripts`. It never replaces a real file or a link pointing elsewhere (reported as `conflict`); `--check` changes nothing and exits 1 on any finding. Re-run it after installing a new host. To update later: `git -C ~/.agents/bundles/skills-workcycle pull`.

### 3. Register the hooks

`install.sh` only places the hook files; each host registers them in its own config. Claude Code, in `~/.claude/settings.json`:

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|Agent", "hooks": [{ "type": "command", "command": "\"$HOME/.agents/hooks/create-plan-no-implement.sh\"", "timeout": 10 }] }
    ],
    "UserPromptSubmit": [
      { "hooks": [{ "type": "command", "command": "\"$HOME/.agents/hooks/create-plan-no-implement.sh\"", "timeout": 10 }] }
    ],
    "SessionStart": [
      { "hooks": [{ "type": "command", "command": "\"$HOME/.agents/hooks/roadmap-session-start.sh\"", "timeout": 10 }] }
    ],
    "PostToolUse": [
      { "matcher": "Bash", "hooks": [{ "type": "command", "command": "\"$HOME/.agents/hooks/push-ci-reminder.sh\"" }] }
    ]
  }
}
```

Merge these into any hooks you already have. Codex (`~/.codex/hooks.json`) and Grok (`~/.grok/hooks/<name>.json`) take the same shape; use the absolute path to your home folder there, in quotes if it contains a space. Matchers per host:

| Event | Claude Code | Codex | Grok | Script |
| ----- | ----------- | ----- | ---- | ------ |
| `PreToolUse` | `Bash\|Agent` | no matcher | `Bash\|run_terminal_command\|spawn_subagent` | `~/.agents/hooks/create-plan-no-implement.sh` |
| `UserPromptSubmit` | no matcher | no matcher | no matcher | `~/.agents/hooks/create-plan-no-implement.sh` |
| `SessionStart` | no matcher | no matcher | not registered | `~/.agents/hooks/roadmap-session-start.sh` |
| `PostToolUse` | `Bash` | not registered | not registered | `~/.agents/hooks/push-ci-reminder.sh` |

The hooks are guard rails (plan-only enforcement, roadmap reminder, CI reminder after a push); the skills run without them.

### 4. Your policy file

The skills defer to `~/AGENTS.md` for your personal rules: testing and publication policy, how to delegate, how to address you. Start from the example and edit it:

```sh
cp -n ~/.agents/bundles/skills-workcycle/AGENTS.example.md ~/AGENTS.md
```

`cp -n` never overwrites: if you already have `~/AGENTS.md`, merge the parts you want from the example by hand.

Without the file the skills still run; they just have no personal rules to defer to. Claude Code reads it when `~/.claude/CLAUDE.md` contains the line `@~/AGENTS.md`.

### 5. Choosing models (optional)

You never have to configure models. Name them when you want to: the closing prompt of `explore` and `explore-design` ends with a line such as

```
implement using <model-id> <effort> <chillin|vibin|tweakin>
```

and lists the model IDs installed on your machine. Fill it in, or delete it and the agent asks you. No tier is ever defaulted: every delegated launch, the auditor that reviews finished work, and any escalation after a second failure are yours to name. With `skills-orchestration`, the model menu comes from `route.py menu`, limited to the families you mark active in its per-user `families.json`.

### 6. Local settings (optional)

Some skills read an untracked `~/.agents/local/workcycle.md` when it exists, for settings that belong to your machine rather than to the skills. Example:

```markdown
## Projects root
`~/Projects/`

## No-project handoffs folder
`~/Projects/handoffs/`

## Workcycle root
`~/Projects/Workcycle Files/`

## Workcycle folders (overrides)
| Project path | Workcycle folder |
|---|---|
| `~/Projects/clients/acme-site` | `Clients/Acme` |

## Workcycle publish
standing go: commit and push the stage's work folder after the secret check; never force-push.

## work-audit client roots
- `~/Projects/clients`

## /end extra steps
(any extra close steps `/end` should run, with which projects they apply to)
```

Sections: `Projects root` (end), `No-project handoffs folder` (handoff, roadmap; default `~/.agents/handoffs/`), `Workcycle root` and `Workcycle folders (overrides)` (every skill and both hooks; optional: one folder holding every project's workcycle files as dated work folders, see the `handoff` skill's Paths; without it the `-handoffs` layout stays), `Workcycle publish` (the cold-start gate's step 8: when the workcycle root is a git repo, a standing go to commit and push each stage's work folder at the end of the stage; without it the skills ask first. An optional `publish at: handoff, end` line (unindented, outside comments and fences; `<!--` counts as a comment marker anywhere, backticks included) limits publishing to those stages: the others keep their docs local and queue them for the next publishing stage; cloud sessions ignore it), `Context upkeep` (end, handoff; optional: a per-task rule such as "append one row to the project's `gate-log.md` beside its `master.md`"; `/handoff` and `/end` then fold the rows after the last `fold` row into `master.md`, `CHANGELOG.md`, `ROADMAP.md` and any stale README Start here), `Project rules` (end), `Mocks folders` (explore-design), `work-audit client roots` (work-audit triage), `/end extra steps` (end).

### 7. Verify

```sh
~/.agents/bundles/skills-workcycle/install.sh --check
cd ~/.agents/bundles/skills-workcycle
python3 -m unittest discover -s skills/work-audit/tests
python3 -m unittest discover -s skills/roadmap/tests
python3 -m unittest discover -s skills/handoff/tests
python3 -m unittest discover -s scripts/tests
CREATE_PLAN_GUARD_SCRIPT=$PWD/hooks/create-plan-no-implement.py python3 -m unittest discover -s hooks -p 'test_*.py'
```

The same suites run on GitHub Actions for every push and pull request to `main` (`.github/workflows/test.yml`).

### 8. Uninstall

Remove the hook entries from each host config, then every link that resolves into the bundle (including relative host links), then the clone:

```sh
python3 - <<'PY'
import glob, os
bundle = os.path.realpath(os.path.expanduser("~/.agents/bundles/skills-workcycle")) + os.sep
dirs = ["~/.agents/skills", "~/.agents/hooks", "~/.agents/scripts", "~/.claude/skills", "~/.hermes/skills", "~/.pi/agent/skills"]
links = [p for d in dirs for p in glob.glob(os.path.join(os.path.expanduser(d), "*"))
         if os.path.islink(p) and os.path.realpath(p).startswith(bundle)]
for p in links:
    os.remove(p)
print(f"removed {len(links)} links")
PY
rm -rf ~/.agents/bundles/skills-workcycle
```

## Cloud sessions (Claude Code on the web, Claude Projects threads)

A cloud session reads nothing from your machine's `~/.claude` or `~/.agents`. What works (tested 2026-11):

1. **A tiny boot plugin in a private marketplace repo of your own**, added on claude.ai (Customize > Plugins > Add > Add marketplace). Keep it frozen: claude.ai copies a marketplace when you add it and does not refresh an installed plugin on demand (a push, a re-sync and a reinstall all left the old copy), so anything that changes must not live in a plugin.
2. **Its SessionStart hook pulls everything else by git**, so a push reaches the next session: clone this bundle (and `skills-orchestration`) and run their `install.sh`, which gives the cloud the same `~/.agents` and `~/.claude/skills` layout as your machine; skills linked this way load in the same session. Hooks have no GitHub login, so anything private (your `AGENTS.md`, a cloud copy of `~/.agents/local/workcycle.md`) must come from a repo **attached to the Project**: attached repos are cloned to `/home/user/<repo>` before hooks run.
3. **Gate every hook on `CLAUDE_CODE_REMOTE=true`**: personal plugins also install on your own machine, where these hooks are already registered.
4. **Attach the repo that holds your `Workcycle root`** (when it is a git repo) to each Project, so stage docs are readable there; the cold-start gate's publish step pushes them back. The cloud may reuse a cached clone with a **detached HEAD and stale `main`/`origin/main`**, so have the setup put it on its default branch before any stage runs: HEAD behind or at `origin/main` → attach; HEAD newer than stale refs → fetch, then attach; the fetch fails → attach anyway (whether HEAD is on origin is unknown; say so in a note: ahead/behind is wrong until the first publish pulls, and that publish refuses any commit outside its paths); the fetch succeeds and shows HEAD holds a commit that is not on origin → leave it detached, and the publish step refuses (exit 4) until the owner sorts it out.

Lavish and the audit stage stay on your machine: in a cloud session they hand off (`explore-design` → Lavish review → Cloud sessions; `work-audit` → Cloud sessions). In cloud sessions `gh` works over the REST API for the repos attached to the session (the GitHub proxy refuses GraphQL, so `gh pr`, `gh issue` and `gh repo view` fail; open a PR with the session's built-in GitHub tools when it has them, else over REST: `gh api` POST to `repos/<owner>/<repo>/pulls` with the fields `head` (the branch), `base` (the default branch), `title`, `body` and `draft=true`); `scripts/wait-ci-deploy.sh` takes the repo from the origin remote and runs there too. Skills whose frontmatter sets `disable-model-invocation` (for example `remind`) stay slash-command only, as on your machine.

## Dependencies

- Python 3 and git.
- `skills-orchestration` is optional. Without it, the Orchestration sections of `create-plan` and `implement` do not apply, `implement` runs single-agent in the session (Chillin semantics, no agents, no tier resolution), and the create-plan hook skips launch detection.
- `scripts/wait-ci-deploy.sh` needs `gh`, `timeout` (coreutils; it bounds every `gh` call by `--timeout`), and `jq` for the Netlify check.
- `explore-design` (refine step and decision pages) and `create-plan` decision pages need Node.js: they run the Lavish review tool with `npx -y lavish-axi@0.1.97` (pinned; bump every call site and `skills/lavish/NOTICE` together). The `/lavish` command is included as `skills/lavish`, adapted from Kun Chen's skill (see Credits and `skills/lavish/NOTICE`).

## Not in this repo

Secrets, runtime state (`~/.agents/state/`), the optional Netlify site map (`~/.agents/scripts/netlify-sites.json`), your policy file `~/AGENTS.md` (start from `AGENTS.example.md`) and your local settings `~/.agents/local/workcycle.md`.

## Credits

- The `lavish` skill is adapted from Kun Chen's [lavish-axi](https://github.com/kunchenguid/lavish-axi) skill (MIT; notice in `skills/lavish/NOTICE`). Lavish Editor itself is Kun Chen's npm package `lavish-axi`, run with `npx` and not redistributed here.
- The Lavish workflow here (the `lavish` skill plus explore-design's `lavish-review.md` and `decision-page.md`) also adapts four rules from Thariq Shihipar's [html-plan](https://github.com/anthropics/claude-plugins-community/tree/main/html-plan) skill (Claude Code team, Anthropic; [announcement](https://x.com/trq212/status/2107192901537329354)).
- explore-design's taste, minimalist-editorial and industrial-brutalist directions are adapted from Leon Lin's [taste-skill](https://github.com/Leonxlnx/taste-skill) (MIT; notice in `skills/explore-design/NOTICE`).
- The `landing-page` skill is adapted from Part A of Elaya's [landing-page-design](https://github.com/elayadesign/ai-design-skills) (MIT; notice in `skills/landing-page/NOTICE`); explore-design's clean-geist direction adapts its visual system (notice in `skills/explore-design/NOTICE`).
- The `be-ambitious` skill is adapted from Dan McAteer's [be-ambitious](https://github.com/DannyMac180/skills/tree/main/be-ambitious) (MIT; prompt by Felix Rieseberg; notice in `skills/be-ambitious/NOTICE`).
- explore-design's liquid glass direction, implement's motion floor (`ui-build/motion.md`) and the usability additions rewrite rules from Kubai087's "999 tips" series on X, with glass code left to his [Glasswork](https://github.com/kubai087/glasswork) (MIT, fetched per project, not redistributed); every source and its read date is in `skills/explore-design/references/sources.md`.
- The motion skill map routes to Emil Kowalski's [skills](https://github.com/emilkowalski/skills) (MIT), installed separately and not redistributed; the polish-pass testing line comes from his polish prompt. The micro-transition shortlist was studied from Subhan's [amicro](https://github.com/Subhan-code/Amicro--Micro-transitions-) (MIT); nothing is copied.
- explore-design's background step and galaxy recipe are the owner's own work; their effects were inspired by [amicro](https://github.com/Subhan-code/Amicro--Micro-transitions-) (MIT, nothing copied), the shockwave and dither/ASCII entries rewrite Kubai087's tips 013 and 003, and the WebGL wallpaper entry points to his [pro-threads](https://github.com/kubai087/pro-threads) (MIT, fetched per project, not redistributed).
- implement's page-craft floor (`skills/implement/references/ui-build/page-craft.md`) adapts rules from taste-skill, from Elaya's [landing-page-design](https://github.com/elayadesign/ai-design-skills) (MIT) and from Paul Bakaus's [impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0); notices in `skills/implement/NOTICE` and `skills/implement/LICENSE-APACHE-2.0.txt`.

## License

MIT. See `LICENSE`.
