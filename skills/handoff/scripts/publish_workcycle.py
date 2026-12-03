#!/usr/bin/env python3
"""Commit and push workcycle docs at the end of a stage (cold-start gate step 8).

Usage: publish_workcycle.py [--stage NAME] [--dry-run] [--owner-approved] [PATH ...]

Each PATH is a work folder or file inside the workcycle root (`## Workcycle root` in
~/.agents/local/workcycle.md), which must be the top of a git work tree; the root itself is not a
valid PATH. Only those paths are committed.

Consent: a line `standing go: yes …` or `standing go: commit and push …` in the `## Workcycle publish`
section (not indented code, a fenced block or an HTML comment) grants a standing go; any other value on a
`standing go:` line there withholds it. Otherwise the script exits 3 and the skill asks the owner,
then runs it again with --owner-approved for that one publish.

Cadence: a line `publish at: handoff, end` in the same section limits publishing to those --stage
values. Any other stage checks its paths, appends them to a queue in the root's git dir
(`workcycle-publish-queue`, one `<token><TAB><path>` line per deferral, never tracked; a `.lock` file
beside it serializes writers), prints "deferred" and exits 0 without asking or publishing. The next publishing run adds
every queued path to its own and, once it exits 0, removes the lines it read (a failure or dry run
keeps them; a path deferred again meanwhile stays queued). An unreadable queue stops the run (exit 4).
A publishing stage given no PATH publishes only the queue (nothing queued: exit 0). Without the line every stage publishes; a
cloud session (CLAUDE_CODE_REMOTE=true) always publishes, since its files do not outlast it.

Steps: refuse unless the upstream remote has exactly one push URL, equal to its fetch URL; refuse
if anything is already staged in the root (so nothing of the user's is ever swept in or lost);
pull --ff-only; check each earlier unpushed commit (renames as both paths, merges against each
parent): it must touch only PATH and pass the secret scan; check with `git add --dry-run` that git
will stage every PATH (an ignored one is refused before anything is staged), then stage PATH,
unstaging it again on any later failure; refuse secrets (names, and
every added line of content incl. binary files, read as bytes); `git commit` (the root's commit
hooks run); push that commit to the upstream branch with an explicit, non-forced refspec, with
WORKCYCLE_PUBLISH set to its SHA so a pre-push hook in the root can refuse hand-written pushes; confirm
with ls-remote that the remote branch is that commit. A repo with a remote but no upstream (e.g. a
detached HEAD in a fresh cloud clone) is refused before committing; a repo with no remote commits
locally (the owner's root may be local-only). A PATH that no longer exists is accepted, after the
pull, when it is tracked or an unpushed commit touches it (a retry); one git never knew is skipped
with a note. The commit itself is checked again (paths and secrets) before it is pushed, since a
commit hook or another process may have staged more after the scan.

Exit codes: 0 published, committed locally (no remote), deferred or nothing to publish · 2 bad usage or a
path outside the root · 3 not configured (ask the owner) · 4 pull, push, scope or commit problem,
or something already staged (ask the owner) · 5 secret found.
"""

import argparse
import fcntl
import os
import re
import subprocess
import sys
import uuid

CONFIG = os.path.join(os.path.expanduser("~"), ".agents", "local", "workcycle.md")
SECRET_NAME = re.compile(r"(^|/)(\.env(\..*)?|\.secrets-[^/]*/.*|.*\.(pem|key)|.*secret.*|.*api[- ]?key.*)$", re.I)
# Same credential forms as roadmap/scripts/doc_check.py, plus Anthropic and fine-grained GitHub keys.
SECRET_TEXT = re.compile(
    r"(postgres(?:ql)?://[^\s:`]+:[^\s@`]+@|mysql://[^\s:`]+:[^\s@`]+@|\bsk-[A-Za-z0-9_-]{20,}"
    r"|\bgh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|\bxox[abpr]-[A-Za-z0-9-]{10,}"
    r"|\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----|\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\."
    r"|(?i:\b(?:password|passwd|secret|api[_-]?key|token)\s*[:=]\s*[\"']?(?![<`~/.])[A-Za-z0-9+/_\-]{12,}))")
ENV = {**os.environ, "GIT_LITERAL_PATHSPECS": "1"}  # a validated path is a path, never pathspec magic
# Every diff the scanner reads: user config (color, external diff, textconv, prefixes, renames) must not reshape it.
DIFF = ["--no-color", "--no-ext-diff", "--no-textconv", "--src-prefix=a/", "--dst-prefix=b/", "--no-renames"]
GRANT = re.compile(r"(yes\b|commit and push\b)", re.I)
QUEUE = "workcycle-publish-queue"  # in the root's git dir: paths deferred stages left for the next publish
MARKER = "WORKCYCLE_PUBLISH"  # set to the pushed SHA on this script's own push, for the root's pre-push hook


class Stop(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code = code


def section(text, name, plain=False):
    """The lines under `## <name>`, up to the next `#`/`##` heading, without fenced code blocks or HTML
    comments. Read line by line in document order: inside a fence nothing counts; outside one, `<!--`
    and `-->` are plain-text markers wherever they stand, backticks included (a settings file should
    not write them in prose). With plain=True, a line that held any comment marker is dropped whole,
    so removing a comment can never join text into a new setting."""
    out, inside_sec, fence, comment = [], False, None, False
    for line in text.splitlines():
        marked = "<!--" in line or "-->" in line  # boundaries are always tracked; plain only filters output
        if comment:  # inside an HTML comment until the first `-->`
            end = line.find("-->")
            if end < 0:
                continue
            comment, line = False, line[end + 3:]
        elif fence:
            if re.fullmatch(rf"[ \t]*{re.escape(fence[0])}{{{len(fence)},}}[ \t]*", line):
                fence = None  # a closing fence carries no info string
            continue
        m = re.match(r"[ \t]*(?:[-*+][ \t]+|\d+[.)][ \t]+)?(`{3,}|~{3,})", line)  # also fences nested in lists
        if m:
            fence = m.group(1)
            continue
        while "<!--" in line:
            start = line.find("<!--")
            end = line.find("-->", start + 4)
            if end < 0:
                comment, line = True, line[:start]
                break
            line = line[:start] + line[end + 3:]
        if re.match(r"#{1,2}[ \t]", line):
            # any heading ends the section; in plain mode only an unmarked source heading opens it
            inside_sec = re.fullmatch(rf"## {re.escape(name)}[ \t]*", line) is not None and not (plain and marked)
        elif inside_sec:
            out.append("" if plain and marked else line)
    return "\n".join(out)


def granted_by(text):
    """True when the publish section has a `standing go:` line and every such line says yes or commit and push."""
    values = [v.strip() for v in re.findall(r"^ {0,3}(?:[-*][ \t]+)?standing go:(.*)$",  # not indented code
                                            section(text, "Workcycle publish"), re.M | re.I)]
    return bool(values) and all(GRANT.match(v) for v in values)


def read_config():
    try:
        with open(CONFIG, encoding="utf-8") as f:
            return f.read()
    except OSError:
        return None


def load(text=None):
    """(root, granted). cloud-config's cloud_setup.py imports this and calls it without arguments."""
    if text is None:
        text = read_config()
    if text is None:
        return None, False
    m = re.search(r"`([^`]*)`", section(text, "Workcycle root"))
    root = os.path.realpath(os.path.expanduser(m.group(1).strip())) if m and m.group(1).strip() else None
    return root, granted_by(text)


def cadence(text):
    """The stages named on `publish at:` lines in the publish section, or None: every stage publishes.
    Only a plain source line that starts with `publish at:` counts (no indent, no list bullet, no
    comment marker anywhere on it); a line inside a fence or an HTML comment never does."""
    stages = set()
    for v in re.findall(r"^publish at:(.*)$", section(text or "", "Workcycle publish", plain=True), re.M | re.I):
        stages.update(s.lower() for s in re.split(r"[\s,`]+", v) if s)
    return stages or None


def queue_path(root):
    """The deferred-path queue: inside the root's git dir, so it is never tracked and outlives the session."""
    p = git(root, "rev-parse", "--git-path", QUEUE).stdout.strip()
    return p if os.path.isabs(p) else os.path.join(root, p)


class QueueLock:
    """Exclusive lock beside the queue: deferring appends and flushing removals never interleave."""
    def __init__(self, path):
        self.path = path + ".lock"

    def __enter__(self):
        self.f = open(self.path, "a")
        fcntl.flock(self.f, fcntl.LOCK_EX)
        return self

    def __exit__(self, *exc):
        fcntl.flock(self.f, fcntl.LOCK_UN)
        self.f.close()


def queued_path(line):
    """A queue line is `<32 hex token>\\t<path>`; any other line (written before tokens) is the path itself."""
    head, sep, rest = line.partition("\t")
    return rest if sep and re.fullmatch(r"[0-9a-f]{32}", head) else line


def read_queue(path):
    """Every queued line, each one deferral with its own token. A missing queue is empty; an unreadable
    or undecodable one stops the run, so pending work is never mistaken for none."""
    try:
        with open(path, encoding="utf-8") as f:
            return [l.rstrip("\n") for l in f if l.strip()]
    except FileNotFoundError:
        return []
    except (OSError, UnicodeDecodeError) as e:
        raise Stop(4, f"not published: cannot read the publish queue {path} ({e}); nothing changed. Fix it, "
                      "then run this again")


def append_queue(path, entries):
    """Queue each path as a new line with a fresh token, after checking the queue is readable."""
    try:
        with QueueLock(path):
            read_queue(path)  # refuses an unreadable or undecodable queue instead of appending to it
            with open(path, "a", encoding="utf-8") as f:
                f.write("".join(f"{uuid.uuid4().hex}\t{e}\n" for e in entries))
    except OSError as e:
        raise Stop(4, f"not deferred: cannot write the publish queue {path} ({e}); nothing changed")


def remove_from_queue(path, flushed):
    """Remove exactly the lines this publish read. Every deferral has its own token, so a path queued
    again meanwhile, or a line another flush already removed, is never consumed twice. Runs after a
    successful publish, so a failure here only warns: the lines stay and the next publish finds
    nothing new in them."""
    try:
        _remove(path, flushed)
    except (OSError, Stop) as e:
        say(f"warning: published, but could not update the publish queue {path}: {e}")


def _remove(path, flushed):
    with QueueLock(path):
        left = read_queue(path)
        for e in flushed:
            if e in left:
                left.remove(e)
        if not left:
            if os.path.exists(path):
                os.remove(path)
            return
        tmp = f"{path}.{os.getpid()}.tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write("".join(e + "\n" for e in left))
        os.replace(tmp, path)


def git(root, *args, check=False, env=None):
    r = subprocess.run(["git", "-C", root, *args], capture_output=True, text=True, encoding="utf-8",
                       errors="replace", env=env or ENV)
    if check and r.returncode != 0:
        raise Stop(4, f"git {args[0]} failed: " + (r.stderr or r.stdout).strip())
    return r


def git_bytes(root, *args):
    r = subprocess.run(["git", "-C", root, *args], capture_output=True, env=ENV)
    if r.returncode != 0:
        raise Stop(4, f"git {args[0]} failed: " + r.stderr.decode("utf-8", "replace").strip())
    return r.stdout


def say(msg):
    print(f"publish: {msg}")


def inside(path, rel):
    return any(path == r or path.startswith(r.rstrip("/") + "/") for r in rel)


def names(root, *args):
    return [f for f in git(root, *args, "--name-only", "-z", *DIFF, check=True).stdout.split("\0") if f]


def secret_check(root, diff_cmd, files, where=""):
    """Refuse secret-looking file names and added lines. The patch is read as bytes and split only at
    git's own LF, so a CR or form feed inside a line cannot cut a key off from its `+` marker."""
    bad = [f for f in files if SECRET_NAME.search(f)]
    patch = git_bytes(root, *diff_cmd, "-p", "--text", "-U0", *DIFF)
    hits, in_hunk = [], False
    for l in patch.split(b"\n"):  # added lines are the `+` lines inside hunks; file headers sit before `@@`
        if l.startswith(b"diff --git ") or l.startswith(b"diff --cc ") or l.startswith(b"diff --combined "):
            in_hunk = False
        elif l.startswith(b"@@"):
            in_hunk = True
        elif in_hunk and l.startswith(b"+") and SECRET_TEXT.search(l.decode("utf-8", "replace")):
            hits.append(l)
    if bad or hits:
        raise Stop(5, f"refused: possible secret{where}; nothing committed or pushed. "
                   + (f"files: {', '.join(bad)}. " if bad else "")
                   + (f"{len(hits)} line(s) look like a key or token." if hits else ""))


def publish(a, root, rel):
    branch = git(root, "symbolic-ref", "-q", "--short", "HEAD").stdout.strip()
    remotes = git(root, "remote").stdout.split()
    upstream = git(root, "rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}").stdout.strip() if branch else ""
    if remotes and not upstream:
        why = "HEAD is detached" if not branch else "the branch has no upstream"
        raise Stop(4, f"not published: {why}, so a push would go nowhere; nothing committed. Check out the "
                      "default branch (git checkout main) or set its upstream, then run this again; ask the owner if unsure")
    remote = git(root, "config", f"branch.{branch}.remote").stdout.strip() if upstream else ""
    merge = git(root, "config", f"branch.{branch}.merge").stdout.strip() if upstream else ""
    if upstream:
        if git(root, "config", "--bool", f"remote.{remote}.mirror").stdout.strip() == "true":
            raise Stop(4, f"not published: remote {remote} is a mirror; ask the owner")
        fetch_url = git(root, "remote", "get-url", "--", remote)
        push_urls = git(root, "remote", "get-url", "--push", "--all", "--", remote)
        if (fetch_url.returncode or push_urls.returncode or not merge.startswith("refs/heads/")
                or push_urls.stdout.split("\n")[:-1] != [fetch_url.stdout.strip()]):
            raise Stop(4, f"not published: the push destination of {upstream} is ambiguous (it needs exactly one push "
                          f"URL, equal to the fetch URL, and a branch upstream); nothing committed. Ask the owner")
    has_head = git(root, "rev-parse", "--verify", "-q", "HEAD").returncode == 0
    if git(root, "diff", "--cached", "--quiet", *(["HEAD"] if has_head else []), "--").returncode != 0:
        raise Stop(4, "not published: something is already staged in the workcycle root; commit or unstage it "
                      "(git restore --staged <path>), then run this again. Nothing was changed")

    if upstream and not a.dry_run:
        pull = git(root, "pull", "--ff-only", "--quiet")
        if pull.returncode != 0:
            raise Stop(4, "pull --ff-only failed (diverged or conflicting); ask the owner:\n" + (pull.stderr or pull.stdout).strip())
        has_head = git(root, "rev-parse", "--verify", "-q", "HEAD").returncode == 0
    base = git(root, "rev-parse", "HEAD", check=True).stdout.strip() if has_head else ""

    known = []
    for r in rel:  # checked after the pull, so a retry sees the remote's real state
        if not os.path.lexists(os.path.join(root, r)) and git(root, "ls-files", "--error-unmatch", "--", r).returncode \
                and not (upstream and git(root, "log", "-1", "--format=%H", f"{upstream}..{base}", "--", r).stdout.strip()):
            say(f"skipped {r}: not on disk, not tracked, not in an unpushed commit (nothing of it to publish)")
            continue
        known.append(r)
    if not known:
        say("nothing to publish in " + ", ".join(rel))
        return 0

    # Earlier unpushed commits ride along on the push: each must stay inside the same paths and pass the
    # secret scan on its own (a file added then removed, or a rename, still leaves the history).
    outgoing = git(root, "rev-list", "--reverse", f"{upstream}..{base}", check=True).stdout.split() if upstream else []
    for c in outgoing:
        touched = names(root, "diff-tree", "-r", "-m", "--root", "--no-commit-id", c)
        stray = [f for f in touched if not inside(f, rel)]
        if stray:
            raise Stop(4, f"not published: earlier unpushed commit {c[:7]} (of {len(outgoing)}) touches files outside "
                          f"{', '.join(rel)}: {', '.join(stray[:5])}. Review and push it, or ask the owner")
        secret_check(root, ["diff-tree", "-r", "-m", "--root", c], touched, where=f" in earlier commit {c[:7]}")

    rel = known
    present = [r for r in rel if os.path.lexists(os.path.join(root, r))
               or git(root, "ls-files", "--error-unmatch", "--", r).returncode == 0]
    if present:  # a dry run stages nothing, so a path git would refuse (an ignored one) never half-stages a batch
        pre = git(root, "add", "--dry-run", "-A", "--", *present)
        if pre.returncode != 0:
            why = " ".join(l.strip() for l in (pre.stderr or pre.stdout).splitlines()
                           if l.strip() and not l.startswith("hint:"))
            raise Stop(4, f"not published: git would not stage this batch ({why}); nothing was staged. Fix or drop "
                          "that path (an ignored path cannot be published), then run this again")
    cached = ["diff", "--cached"] + (["HEAD"] if has_head else [])
    def unstage():
        r = git(root, "reset", "-q", "--", *present) if has_head else \
            git(root, "rm", "-q", "-r", "--cached", "--ignore-unmatch", "--", *present)
        if r.returncode:
            say(f"warning: could not unstage {', '.join(present)} (run `git restore --staged` on them in the root "
                f"before the next publish): {(r.stderr or r.stdout).strip()}")
    try:
        if present:
            git(root, "add", "-A", "--", *present, check=True)
        changed = names(root, *cached)
        if changed:
            secret_check(root, cached, changed)
    except Stop:
        unstage()  # the index was empty before, so this restores it exactly
        raise
    if a.dry_run:
        unstage()
        say(f"dry run: would commit {len(changed)} file(s)" + (": " + ", ".join(changed[:10]) if changed else "")
            + (f" and push {len(outgoing)} earlier commit(s)" if outgoing else ""))
        return 0
    if not changed and not outgoing:
        say("nothing to publish in " + ", ".join(rel))
        return 0
    msg = f"{a.stage}: {', '.join(rel)}"
    sha = base
    if changed:
        moved = ("not published: HEAD moved while publishing (another commit or a branch switch); nothing "
                 "pushed. Check `git log` in the root, then run this again")
        head = lambda: git(root, "rev-parse", "-q", "--verify", "HEAD").stdout.strip()
        if git(root, "symbolic-ref", "-q", "--short", "HEAD").stdout.strip() != branch or head() != base:
            unstage()
            raise Stop(4, moved)
        commit = git(root, "commit", "-q", "-m", msg)  # commits only the index, which holds only PATH; hooks run
        if commit.returncode != 0:
            unstage()
            raise Stop(4, moved if head() != base else "commit refused (a commit hook, or git); nothing committed. "
                       "Ask the owner:\n" + (commit.stderr or commit.stdout).strip())
        sha = head()
        parent = git(root, "rev-parse", "-q", "--verify", "HEAD^").stdout.strip()
        if parent != base or git(root, "symbolic-ref", "-q", "--short", "HEAD").stdout.strip() != branch:
            raise Stop(4, moved)  # never push a commit that is not exactly the base plus PATH
        # Check the commit itself, not the earlier scan: a commit hook or another process may have staged more.
        final = names(root, "diff-tree", "-r", "--root", "--no-commit-id", sha)
        stray = [f for f in final if not inside(f, rel)]
        if stray:
            raise Stop(4, f"not published: commit {sha[:7]} also holds {', '.join(stray[:5])} (staged by a commit hook or "
                          "another process); it stays local, nothing pushed. Review it, or ask the owner")
        secret_check(root, ["diff-tree", "-r", "--root", sha], final, where=f" in commit {sha[:7]}; it stays local")
    short = sha[:7]
    if not remotes:
        say(f"committed {short} ({len(changed)} file(s)); the repo has no remote, so nothing to push")
        return 0
    # The marker lets a pre-push hook in the root tell this push from a hand-written one.
    push = git(root, "push", "--quiet", "--no-follow-tags", "--recurse-submodules=no", remote, f"{sha}:{merge}",
               env={**ENV, MARKER: sha})
    if push.returncode != 0:
        raise Stop(4, f"committed {short} but push failed; run this again once fixed, or ask the owner:\n"
                      + (push.stderr or push.stdout).strip())
    seen = [l.split("\t")[0] for l in git(root, "ls-remote", "--", remote, merge).stdout.splitlines()
            if l.endswith("\t" + merge)]
    if seen != [sha]:
        raise Stop(4, f"pushed, but {remote} {merge} does not show {short}; check the remote, or ask the owner")
    say(f"pushed {short} ({len(changed)} file(s)" + (f", {len(outgoing)} earlier commit(s)" if outgoing else "") + f"): {msg}")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(add_help=True)
    ap.add_argument("--stage", default="stage")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--owner-approved", action="store_true",
                    help="the owner approved this one publish in chat (no standing go configured)")
    ap.add_argument("paths", nargs="*", help="none: publish only what earlier stages deferred")
    a = ap.parse_args(argv)

    text = read_config()  # one read: root, consent and cadence come from the same snapshot
    root, granted = load(text) if text is not None else (None, False)
    if not root:
        say("no workcycle root configured; nothing to publish")
        return 3
    stages = cadence(text)
    deferred = (stages is not None and a.stage.lower() not in stages
                and os.environ.get("CLAUDE_CODE_REMOTE") != "true")  # a cloud VM's files do not outlast it
    if not (deferred or granted or a.owner_approved):  # deferring sends nothing anywhere, so it needs no consent
        say("no standing go in workcycle.md → Workcycle publish; ask the owner, then rerun with --owner-approved")
        return 3
    top = git(root, "rev-parse", "--show-toplevel")
    if top.returncode != 0 or os.path.realpath(top.stdout.strip()) != root:
        say(f"workcycle root {root} is not the top of a git work tree")
        return 3

    rel = []
    for p in a.paths:
        real = os.path.realpath(os.path.expanduser(p))
        if real == root:
            say("refusing the whole workcycle root; name the stage's work folder or files")
            return 2
        if not real.startswith(root + os.sep):
            say(f"refusing a path outside the workcycle root: {p}")
            return 2
        if any(c in real for c in "\n\r\t"):
            say(f"refusing a path with a line break or tab (the publish queue holds one path per line): {p!r}")
            return 2
        rel.append(os.path.relpath(real, root))

    when = " or ".join(sorted(stages)) if stages else ""
    qpath = queue_path(root)
    try:
        if deferred:
            if not rel:
                say("nothing to defer: no paths given")
                return 0
            if a.dry_run:
                say(f"dry run: would defer {', '.join(rel)} to the next {when} publish (publish at: in workcycle.md)")
                return 0
            append_queue(qpath, list(dict.fromkeys(rel)))
            say(f"deferred {', '.join(rel)}: kept local and queued; the next {when} publish carries it "
                "(publish at: in workcycle.md)")
            return 0

        snapshot = read_queue(qpath)  # what earlier stages deferred rides along on this publish
        queued, rejected = [], []
        for line in snapshot:
            r = queued_path(line)
            real = os.path.realpath(os.path.join(root, r))
            if real == root or not real.startswith(root + os.sep):
                say(f"dropped queued path {r}: not inside the workcycle root")
                rejected.append(line)
            elif r not in rel and r not in queued:
                queued.append(r)
        if queued:
            say(f"including {len(queued)} queued path(s) from earlier stages: {', '.join(queued)}")
        if not rel and not queued:
            if rejected and not a.dry_run:
                remove_from_queue(qpath, rejected)  # a dropped line leaves the queue, as reported
            say("nothing to publish: no paths given and nothing valid queued")
            return 0
        code = publish(a, root, rel + queued)
        if code == 0 and not a.dry_run and snapshot:
            remove_from_queue(qpath, snapshot)  # only what this run read; later deferrals stay queued
        return code
    except Stop as e:
        say(str(e))
        return e.code  # a failed publish leaves the queue as it was, so the next publish retries it


if __name__ == "__main__":
    sys.exit(main())
