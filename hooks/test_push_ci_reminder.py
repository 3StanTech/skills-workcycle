#!/usr/bin/env python3
"""Candidate commands are data; none is executed."""
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

HOOK = Path(__file__).with_name("push-ci-reminder.py")


def run(payload: str) -> subprocess.CompletedProcess:
    return subprocess.run(["python3", str(HOOK)], input=payload, text=True, capture_output=True)


def reminds(command: str, response=None) -> bool:
    event = {"tool_input": {"command": command}}
    if response is not None:
        event["tool_response"] = response
    r = run(json.dumps(event))
    assert r.returncode == 0, r.stderr
    if not r.stdout.strip():
        return False
    out = json.loads(r.stdout)["hookSpecificOutput"]
    assert out["hookEventName"] == "PostToolUse"
    return "wait-ci-deploy.sh" in out["additionalContext"]


class Pushes(unittest.TestCase):
    def test_reminds(self):
        for c in ["git push", "git push origin main", "npm test && git push origin main",
                  "git -C /repo push", 'git -C "/a repo" push', "GIT_SSH_COMMAND=x git push",
                  "git add -A; git commit -m x; git push"]:
            self.assertTrue(reminds(c), c)

    def test_silent(self):
        for c in ["git status", "git pushd", "echo git push", "git push --dry-run origin main",
                  "gh pr create", "git log --oneline"]:
            self.assertFalse(reminds(c), c)

    def test_failed_push_is_silent(self):
        self.assertFalse(reminds("git push", {"is_error": True}))

    def test_silent_in_workcycle_root(self):
        with tempfile.TemporaryDirectory() as home:
            root = os.path.join(home, "Workcycle Files")
            os.makedirs(os.path.join(home, ".agents", "local"))
            os.makedirs(os.path.join(root, "App"))
            nested = os.path.join(root, "App", "product")  # a separate repo inside the root
            os.makedirs(nested)
            for repo in (root, nested):
                subprocess.run(["git", "init", "-q", repo], check=True)
            with open(os.path.join(home, ".agents", "local", "workcycle.md"), "w") as f:
                f.write(f"# Local\n\n## Workcycle root\n\n`{root}`\n\n## Other\n")
            env = {**os.environ, "HOME": home}
            def says(command, cwd):
                r = subprocess.run(["python3", str(HOOK)], input=json.dumps(
                    {"tool_input": {"command": command}, "cwd": cwd}), text=True, capture_output=True, env=env)
                return bool(r.stdout.strip())
            # silent only for a bare `git push` whose cwd is in the root
            self.assertFalse(says("git push", root))
            self.assertFalse(says("git push origin main", os.path.join(root, "App")))
            self.assertFalse(says("  git push --no-verify origin main  ", root))
            self.assertTrue(says("git push", home))
            self.assertTrue(says("git push", nested))  # its own repo, so its own CI
            self.assertTrue(says("git push", "bad\0cwd"))  # malformed cwd: no crash, no silence
            self.assertTrue(says("git push", "relative/path"))
            # every other command shape reminds, wherever it ran: no shell reading beyond the bare form
            for command in (f'cd "{root}" && git push', f'git -C "{root}" push', "cd /tmp && git push",
                            "true || cd /tmp; git push", 'printf "%s" ";" cd /tmp; git push',
                            "git add -A; git push", "git push | cat", "git push $REMOTE",
                            'git push "unbalanced', "git push origin `x`", "git push > log"):
                self.assertTrue(says(command, root), command)
            with open(os.path.join(home, ".agents", "local", "workcycle.md"), "w") as f:
                f.write(f"# Local\n\n```\n## Workcycle root\n\n`{home}`\n```\n\n## Other\n")
            self.assertTrue(says("git push", home))  # a fenced example is not the setting

    def test_malformed_input(self):
        for payload in ["", "not json", "[]", json.dumps({"tool_input": {"command": 5}})]:
            r = run(payload)
            self.assertEqual(r.returncode, 0)
            self.assertEqual(r.stdout.strip(), "")


if __name__ == "__main__":
    unittest.main()
