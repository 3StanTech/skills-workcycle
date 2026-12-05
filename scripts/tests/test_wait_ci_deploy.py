"""Behaviour tests for scripts/wait-ci-deploy.sh: how it finds the repo and how it reports gh failures.

Cloud sessions reach GitHub through a proxy that refuses GraphQL (`gh repo view`, `gh pr`) and serves
REST only for the repos attached to the session, so the script must take owner/name from the origin
remote and explain the proxy's "not enabled for this session" 403. A fake `gh` on PATH logs every call
and answers from the scenario. Run: python3 -m unittest discover -s scripts/tests
"""

import os
import shutil
import subprocess
import tempfile
import time
import unittest

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPT = os.path.join(HERE, "..", "wait-ci-deploy.sh")

FAKE_GH = r"""#!/bin/sh
echo "$*" >> "$GH_LOG"
case "$*" in
  "repo view"*) echo "fallback/repo"; exit 0 ;;
esac
if [ -n "$GH_FAIL" ]; then echo "$GH_FAIL" >&2; exit 1; fi
# a stalled request: exec, so the deadline kills the sleeper itself, as it would the single-process gh
if [ -n "$GH_SLEEP" ]; then exec sleep "$GH_SLEEP"; fi
case "$*" in *"name,conclusion,url"*)
  if [ -n "$GH_FAIL_SUMMARY" ]; then echo "$GH_FAIL_SUMMARY" >&2; exit 1; fi ;;
esac
case "$*" in
  "run list"*"status,conclusion"*) echo "$GH_RUNS" ;;
  "run list"*) echo "  run test: done https://example.invalid/run" ;;
  "api repos/"*"/status"*"-q"*) case "$*" in *statuses*length*) echo "0 0 0" ;; esac ;;
  *) ;;
esac
exit 0
"""


class WaitCiDeploy(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp()
        self.addCleanup(shutil.rmtree, self.tmp, ignore_errors=True)
        self.bin = os.path.join(self.tmp, "bin")
        os.makedirs(self.bin)
        gh = os.path.join(self.bin, "gh")
        with open(gh, "w") as f:
            f.write(FAKE_GH)
        os.chmod(gh, 0o755)
        self.repo = os.path.join(self.tmp, "repo")
        self.log = os.path.join(self.tmp, "gh.log")
        self.env = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "CLAUDE_CODE_", "GH_"))}
        self.env.update({"PATH": self.bin + os.pathsep + os.environ["PATH"], "HOME": self.tmp,
                         "GH_LOG": self.log, "GH_RUNS": "1 0 0", "GIT_CONFIG_NOSYSTEM": "1",
                         "GIT_AUTHOR_NAME": "t", "GIT_AUTHOR_EMAIL": "t@example.com",
                         "GIT_COMMITTER_NAME": "t", "GIT_COMMITTER_EMAIL": "t@example.com"})
        for args in (["init", "-q", self.repo], ["-C", self.repo, "commit", "-q", "--allow-empty", "-m", "x"]):
            subprocess.run(["git", *args], env=self.env, check=True, capture_output=True)

    def run_script(self, remote=None, *args, **env):
        if remote is not None:
            subprocess.run(["git", "-C", self.repo, "remote", "remove", "origin"], env=self.env, capture_output=True)
            subprocess.run(["git", "-C", self.repo, "remote", "add", "origin", remote], env=self.env, check=True)
        r = subprocess.run(["bash", SCRIPT, "--timeout", "20", *args], cwd=self.repo,
                           env={**self.env, **env}, capture_output=True, text=True, timeout=60)
        calls = []
        if os.path.exists(self.log):
            with open(self.log) as f:
                calls = f.read().splitlines()
        return r, calls

    def test_repo_comes_from_every_github_remote_form(self):
        for remote in ("https://github.com/Owner/Repo.git", "https://x-access-token@github.com/Owner/Repo",
                       "git@github.com:Owner/Repo.git", "ssh://git@github.com/Owner/Repo"):
            with self.subTest(remote=remote):
                if os.path.exists(self.log):
                    os.remove(self.log)
                r, calls = self.run_script(remote, CLAUDE_CODE_REMOTE="true")
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                self.assertIn("commit Owner/Repo@", r.stdout)
                self.assertFalse([c for c in calls if c.startswith("repo view")], calls)

    def test_cloud_without_a_github_remote_asks_for_repo(self):
        for remote in ("https://gitlab.com/Owner/Repo.git", "https://evil.example/github.com/Owner/Repo"):
            with self.subTest(remote=remote):
                r, calls = self.run_script(remote, CLAUDE_CODE_REMOTE="true")
                self.assertEqual(r.returncode, 4)
                self.assertIn("pass --repo", r.stderr)
                self.assertFalse([c for c in calls if c.startswith("repo view")], calls)

    def test_off_cloud_falls_back_to_gh_repo_view(self):
        r, calls = self.run_script("https://gitlab.com/Owner/Repo.git")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertIn("commit fallback/repo@", r.stdout)

    def test_unattached_repo_gets_the_attach_message(self):
        r, _ = self.run_script("https://github.com/Owner/Repo", CLAUDE_CODE_REMOTE="true",
                               GH_FAIL="HTTP 403: GitHub access to this repository is not enabled for this session.")
        self.assertEqual(r.returncode, 4)
        self.assertIn("attach Owner/Repo to the cloud session or Project", r.stderr)

    def test_other_gh_failures_keep_their_message(self):
        r, _ = self.run_script("https://github.com/Owner/Repo", GH_FAIL="HTTP 500: boom")
        self.assertEqual(r.returncode, 4)
        self.assertIn("HTTP 500: boom", r.stderr)
        self.assertIn("gh run list failed", r.stderr)

    def test_failed_run_is_a_failure(self):
        r, _ = self.run_script("https://github.com/Owner/Repo", GH_RUNS="1 0 1")
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn("RESULT failure", r.stdout)

    def test_stalled_gh_call_ends_at_the_timeout(self):
        start = time.monotonic()
        r, _ = self.run_script("https://github.com/Owner/Repo", "--timeout", "2", GH_SLEEP="30")
        self.assertLess(time.monotonic() - start, 10)
        self.assertEqual(r.returncode, 2, r.stdout + r.stderr)
        self.assertIn("RESULT timeout", r.stdout)

    def test_summary_failure_is_not_a_success(self):
        r, _ = self.run_script("https://github.com/Owner/Repo", CLAUDE_CODE_REMOTE="true",
                               GH_FAIL_SUMMARY="HTTP 403: GitHub access to this repository is not enabled for this session.")
        self.assertEqual(r.returncode, 4, r.stdout + r.stderr)
        self.assertNotIn("RESULT success", r.stdout)
        self.assertIn("attach Owner/Repo to the cloud session or Project", r.stderr)


if __name__ == "__main__":
    unittest.main()
