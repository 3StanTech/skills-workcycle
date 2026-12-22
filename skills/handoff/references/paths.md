# Paths

The single owner of where workcycle files go; the other skills point here. Read `~/.agents/local/workcycle.md` first. Nothing here is ever inside a product repo; the workcycle root may be its own private repo.

## With a `## Workcycle root` section

- The project's **workcycle folder** is `<root>/<name>`. `<name>` is the `## Workcycle folders (overrides)` entry for the project path (longest prefix wins), else the basename of the nearest folder holding `master.md`, else of the git root; no project → `<root>/General`. `<handoffs-root>` in these skills means this folder.
- Each piece of work gets a **work folder**, `<workcycle folder>/<YYYY-MM-DD>-<slug>/`, created by its first stage (explore, explore-design, a plan or page plan with no explore doc, a handoff nothing owns); later stages write into the work folder of the doc they were given. Inside, created when needed: `plans/` (explore docs, plans, page plans), `handoffs/`, `audits/`, `runs/`, `mocks/`, and `ROADMAP.md` for a roadmap.
- The project's `master.md` and other gitignored context files live at the workcycle folder's root, and the project keeps symlinks to them.
- Finished work folders move to `<workcycle folder>/_archive/` when eligible (`end` skill step 11 owns the rule).

## Without it (the default)

- `<handoffs-root>`: project is a git repo → `<project-parent>/<project-name>-handoffs/`; project folder is not a git repo (it may contain one) → `<project>/handoffs/`; no project → the no-project handoffs folder in `~/.agents/local/workcycle.md`, else `~/.agents/handoffs/`.
- A roadmap's **work folder** is `<handoffs-root>/roadmap-<slug>/`; other docs use `<handoffs-root>/plans/`, `audits/` and its root.

## Another host's paths

A doc written on another host names paths under that host's workcycle root (a cloud session's `/home/user/workcycle-files/…`, the owner machine's own root). Before opening one, pull the root when it is a git repo (`git -C <root> pull --ff-only`), then read the path with the other host's root prefix replaced by this host's root (the part after `workcycle-files/` or after the local root is the same on both). Write new paths with this host's root as usual.
