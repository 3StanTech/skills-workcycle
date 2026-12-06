// chrome-run.mjs (explore-design live-viewer template; Node 22+, built-ins only): the one Chrome
// lifecycle shared by tools/boardshots.mjs and tools/sandbox-e2e.mjs, so both start, time out and
// clean up the same way.
//
//   findChrome()                       CHROME_PATH, else the macOS default, else google-chrome /
//                                      chromium on PATH; null when none is found
//   runTool({ name, limitMs, profilePrefix }, main)
//                                      runs main(ctx) under a process-wide deadline and owns the
//                                      tool's only exit. ctx.launch({ width, height, extraArgs }) starts headless
//                                      Chrome (temp profile, own process group) and returns { port,
//                                      profile, pid }; ctx.onShutdown(fn) adds a cleanup (WebSocket,
//                                      server); ctx.tempDir(prefix) makes a temp folder removed at
//                                      the end; ctx.onTimeout(fn) runs just before the timeout line;
//                                      ctx.onExit(fn) runs once, just before the exit, with the final
//                                      exit code (a report records the real result); its return value
//                                      is ignored and a throw makes the exit 2; ctx.timedOut tells
//                                      main to stop reporting.
//   stopGroup(pid, deps)               ends a process group; { gone } or { gone: false, reason }
//
// Exit codes: main's 0 or 1; 2 when main throws (its message is printed), when the run took longer
// than its limit (`timeout: <name> did not finish in <s> s`), or when any cleanup step fails. Every
// path ends in one finish(): shutdown first, then the single exit. A run becomes timed out in one
// place (the timeout hooks, then the timeout line, once), whoever notices first: the deadline timer,
// or the monotonic clock checked after shutdown (synchronous work can keep the timer from firing).
// The exit code is then settled, and the exit hooks run once with it; the hook pass is outside the
// time limit (the timers are cleared before it). Cleanup is asynchronous (profile removal included),
// so the deadline and the backstop can fire while it waits: if cleanup hangs, the backstop 15 s after
// the deadline prints what may remain and exits 2. A single synchronous step that never yields cannot
// be interrupted from inside the process.
//
// Why the whole process group goes before the profile: Chrome's helpers (the network service) can
// outlive the main process and write into the profile after it was removed. Chrome is started in
// its own group; shutdown sends SIGTERM to the group, waits up to 3 s, then SIGKILL and up to 1 s,
// and checks again. Only ESRCH proves the group is gone (EPERM means alive and out of reach). A group
// still alive keeps its profile (removing it under a live Chrome is what leaked before) and fails
// the run; so does any profile or temp folder that cannot be removed.
//
// deps (kill, rm, sleep, exit) default to the real functions. They exist so the recorded probes can
// simulate what real fixtures cannot produce without root: EPERM and a group that survives SIGKILL.
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const realDeps = {
  kill: (pid, sig) => process.kill(pid, sig),
  rm: (p) => fs.promises.rm(p, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }),
  sleep,
  exit: (code) => process.exit(code),
};

export function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const mac = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  if (fs.existsSync(mac)) return mac;
  for (const n of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) { try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch {} }
  return null;
}

export async function stopGroup(pid, deps = realDeps) {
  const probe = () => {
    try { deps.kill(-pid, 0); return { alive: true, reason: 'still answers' }; }
    catch (e) { return e.code === 'ESRCH' ? { alive: false } : { alive: true, reason: `${e.code || e.message} on signal 0` }; }
  };
  const waitGone = async (ms) => {
    for (let t = 0; t < ms; t += 100) { if (!probe().alive) return true; await deps.sleep(100); }
    return !probe().alive;
  };
  if (!probe().alive) return { gone: true };
  try { deps.kill(-pid, 'SIGTERM'); } catch {}
  if (await waitGone(3000)) return { gone: true };
  try { deps.kill(-pid, 'SIGKILL'); } catch {}
  if (await waitGone(1000)) return { gone: true };
  const last = probe();
  return last.alive ? { gone: false, reason: last.reason === 'still answers' ? 'still answers after SIGKILL' : last.reason } : { gone: true };
}

export function runTool({ name, limitMs, profilePrefix = name, deps: given = {} }, main) {
  const deps = { ...realDeps, ...given };
  const launched = []; // { profile, pid }
  const temps = [];
  const cleanups = [];
  const timeoutHooks = [];
  const exitHooks = [];
  const started = performance.now();
  let timedOut = false, exited = false, shuttingDown = null, backstop = null;
  const overdue = () => performance.now() - started > limitMs;
  // The one way a run becomes timed out, whoever notices first (the timer, or the monotonic clock
  // checked after shutdown): the timeout hooks run and the timeout line is printed, exactly once.
  const markTimedOut = () => {
    if (timedOut) return;
    timedOut = true;
    for (const fn of timeoutHooks) { try { fn(); } catch {} }
    console.error(`timeout: ${name} did not finish in ${Math.round(limitMs / 1000)} s`);
  };

  const shutdown = () => (shuttingDown ??= (async () => {
    let ok = true;
    for (const fn of [...cleanups].reverse()) { try { await fn(); } catch (e) { console.error(`${name}: cleanup step failed: ${e.message}`); ok = false; } }
    for (const l of launched) {
      if (l.pid) {
        const r = await stopGroup(l.pid, deps);
        if (!r.gone) { console.error(`${name}: Chrome process group ${l.pid} still running (${r.reason}); profile left at ${l.profile}`); ok = false; continue; }
      }
      try { await deps.rm(l.profile); } catch (e) { console.error(`${name}: could not remove the Chrome profile ${l.profile}: ${e.message}`); ok = false; }
    }
    for (const t of temps) { try { await deps.rm(t); } catch (e) { console.error(`${name}: could not remove ${t}: ${e.message}`); ok = false; } }
    return ok;
  })());
  // code is settled (timeout state and cleanup result included). Every exit hook runs once with it, in
  // order; a return value is ignored, and a throw makes the exit 2.
  const exit = (code) => {
    if (exited) return;
    exited = true;
    clearTimeout(deadline); clearTimeout(backstop);
    let hookFailed = false;
    for (const fn of exitHooks) { try { fn(code); } catch (e) { console.error(`${name}: ${e.message}`); hookFailed = true; } }
    deps.exit(hookFailed ? 2 : code);
  };
  const finish = async (code) => {
    const ok = await shutdown();
    if (overdue()) markTimedOut(); // synchronous work kept the deadline timer from firing
    exit(timedOut || !ok ? 2 : code);
  };
  const deadline = setTimeout(() => {
    markTimedOut();
    backstop = setTimeout(() => {
      console.error(`${name}: cleanup did not finish; Chrome or its profile may remain: ${launched.map((l) => l.profile).join(', ') || 'none started'}`);
      exit(2);
    }, 15000);
    finish(2);
  }, limitMs);

  const ctx = {
    get timedOut() { return timedOut; },
    onShutdown: (fn) => { cleanups.push(fn); },
    onTimeout: (fn) => { timeoutHooks.push(fn); },
    onExit: (fn) => { exitHooks.push(fn); },
    tempDir: (prefix) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), `${prefix}-`)); temps.push(d); return d; },
    async launch({ width, height, extraArgs = [] }) {
      const chrome = findChrome();
      if (!chrome) throw new Error('Chrome not found: set CHROME_PATH');
      const rec = { profile: fs.mkdtempSync(path.join(os.tmpdir(), `${profilePrefix}-`)), pid: null };
      launched.push(rec);
      const proc = spawn(chrome, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${rec.profile}`, '--no-first-run', ...extraArgs, `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore', detached: true });
      rec.pid = proc.pid ?? null;
      let launchError = null;
      proc.once('error', (e) => { launchError = e; });
      let port;
      // A cold Chrome profile can take over 10 s to open its debugging port on a busy machine.
      for (let i = 0; i < 300 && !port && !launchError && !timedOut; i++) {
        await sleep(100);
        try { port = Number(fs.readFileSync(path.join(rec.profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); } catch {}
      }
      if (launchError) throw new Error(`Chrome could not start (${chrome}): ${launchError.message}`);
      if (!port) throw new Error('Chrome did not open its debugging port within 30 s');
      return { port, profile: rec.profile, pid: rec.pid };
    },
  };

  Promise.resolve()
    .then(() => main(ctx))
    .then((code) => finish(Number.isInteger(code) ? code : 0), (e) => { if (!timedOut) console.error(`${name}: ${e.message}`); return finish(2); });
  return ctx;
}

// "--time-limit <s>" (whole seconds, 1 to 86400, at most once): seconds, or the default; null when
// malformed. The cap keeps the limit and its backstop inside Node's timer range.
export const MAX_LIMIT_S = 86400;
export function timeLimitArg(argv, defaultSeconds) {
  const at = argv.indexOf('--time-limit');
  if (at < 0) return defaultSeconds;
  if (argv.indexOf('--time-limit', at + 1) >= 0) return null;
  const v = argv[at + 1];
  return /^[1-9]\d*$/.test(v ?? '') && Number(v) <= MAX_LIMIT_S ? Number(v) : null;
}
