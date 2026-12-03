#!/usr/bin/env python3
"""PostToolUse/Bash: after a successful `git push`, tell the agent to wait for CI and deploy.

The wait itself is ~/.agents/scripts/wait-ci-deploy.sh (full SHA, bounded). This hook only
adds context so a push outside /implement or develop is still followed by the wait.
Prints nothing and exits 0 for anything else, including malformed input, and for a bare `git push`
run from inside the private workcycle root (`## Workcycle root` in ~/.agents/local/workcycle.md,
read by the handoff skill's publish_workcycle.py), which has no CI. Any other way of pushing there
still gets the reminder (its pre-push hook refuses hand pushes anyway).
"""
from __future__ import annotations

import importlib.util
import json
import os
import re
import subprocess
import sys

PATH = r"(\"[^\"]+\"|'[^']+'|[^\s;&|]+)"
PUSH = re.compile(r"(?:^|[;&|]\s*|\n\s*)(?:\S+=\S+\s+)*git\s+(?:-C\s+" + PATH + r"\s+)?push\b(?![^\n;&|]*--dry-run)")
NOTE = ("A git push just ran. Before reporting it done, run ~/.agents/scripts/wait-ci-deploy.sh "
        "in the foreground (from the pushed repo) and report its result; none-found or timeout is not a pass.")


def workcycle_root():
    """The root as the publisher reads it (same section, fence and comment rules), or None."""
    here = os.path.dirname(os.path.realpath(__file__))
    script = os.path.join(here, "..", "skills", "handoff", "scripts", "publish_workcycle.py")
    try:
        sys.dont_write_bytecode = True
        spec = importlib.util.spec_from_file_location("publish_workcycle", script)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod.load()[0]
    except Exception:
        return None


# A bare push: the whole command is `git push` with plain arguments (no quotes, operators, redirects,
# substitutions, `cd` or `-C`), so it surely ran in the event's cwd.
BARE_PUSH = re.compile(r"git push(?: [A-Za-z0-9._/:@+=-]+)*")


def in_workcycle_root(command: str, cwd) -> bool:
    """True only for a bare `git push` run where Git's own top level is the workcycle root (so not
    from a separate repo nested under it). Every other command shape keeps the reminder: reading
    shell text any further is not reliable."""
    try:
        if not BARE_PUSH.fullmatch(command.strip()) or not isinstance(cwd, str) or not os.path.isabs(cwd):
            return False
        root = workcycle_root()
        if not root:
            return False
        top = subprocess.run(["git", "-C", cwd, "rev-parse", "--show-toplevel"], capture_output=True, timeout=2)
        raw = top.stdout[:-1] if top.stdout.endswith(b"\n") else top.stdout  # bytes: only Git's own "\n" goes
        return top.returncode == 0 and bool(raw) and os.path.realpath(os.fsdecode(raw)) == root
    except (ValueError, OSError, TypeError, subprocess.SubprocessError):
        return False


def main() -> int:
    try:
        event = json.load(sys.stdin)
        command = event.get("tool_input", {}).get("command", "")
    except Exception:
        return 0
    if not isinstance(command, str):
        return 0
    if not PUSH.search(command) or in_workcycle_root(command, event.get("cwd")):
        return 0
    response = event.get("tool_response")
    if isinstance(response, dict) and (response.get("interrupted") or response.get("is_error")):
        return 0
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PostToolUse", "additionalContext": NOTE}}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
