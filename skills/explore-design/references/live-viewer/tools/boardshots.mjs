// boardshots.mjs (explore-design live-viewer template; Node 22+, built-ins only, Chrome over CDP).
// Screenshots each panel of a static suggestion board (coded-mocks.md -> Suggestion boards), so the
// owner gets one sheet in chat before any live option is built. Chrome is found, started, timed and
// cleaned up by tools/chrome-run.mjs (shared with sandbox-e2e.mjs).
//
//   node tools/boardshots.mjs <board.html> <out-dir> <prefix> [--width 1440] [--time-limit 60]
//
// Every element matching .panel[id] is captured whole (also below the first screen) to
// <out-dir>/<prefix>-<id>.png at device scale 1; the ids are printed one per line. The board is
// opened from disk (file://), so its relative tokens, fonts and photographs load as they are.
// Exit 0 when every panel was written; 2 on a setup error, no panel, the time limit (seconds, default
// 60), or a cleanup that could not end Chrome or remove its temporary profile.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { runTool, timeLimitArg } from './chrome-run.mjs';

const argv = process.argv.slice(2);
const usage = 'usage: node tools/boardshots.mjs <board.html> <out-dir> <prefix> [--width 1440] [--time-limit 60]';
const valued = ['--width', '--time-limit'];
const taken = new Set(valued.flatMap((f) => { const i = argv.indexOf(f); return i >= 0 ? [i, i + 1] : []; }));
const operands = argv.filter((_, i) => !taken.has(i));
const wAt = argv.indexOf('--width');
const width = wAt >= 0 ? Number(argv[wAt + 1]) : 1440;
const limitS = timeLimitArg(argv, 60);
const [board, outDir, prefix] = operands;
// A usage error is reported and the run never starts (exit 2): chrome-run's exit path stays the only exit.
const usageError = operands.length !== 3 || operands.some((a) => a.startsWith('--')) || valued.some((f) => argv.filter((a) => a === f).length > 1)
  || !Number.isInteger(width) || width < 320 || limitS === null ? usage
  : !fs.existsSync(board) ? `board not found: ${board}`
  : !/^[a-z0-9._-]+$/i.test(prefix) ? 'prefix: letters, digits, dot, dash and underscore only' : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (usageError) { console.error(usageError); process.exitCode = 2; }
else runTool({ name: 'boardshots', limitMs: limitS * 1000, profilePrefix: 'boardshots' }, async (ctx) => {
  const { port } = await ctx.launch({ width, height: 1000, extraArgs: ['--hide-scrollbars'] });
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  if (!target) throw new Error('no page target');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  ctx.onShutdown(() => ws.close());
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', () => j(new Error('debugger connection failed')), { once: true }); });
  let id = 0, lostDebugger = null; // once the debugger connection closes, every pending and later call fails
  const pending = new Map();
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
  const lost = new Promise((_, j) => ws.addEventListener('close', () => {
    lostDebugger = new Error('the debugger connection closed (Chrome exited or crashed)');
    for (const done of pending.values()) done({ error: { message: lostDebugger.message } });
    pending.clear();
    j(lostDebugger);
  }, { once: true }));
  lost.catch(() => {});
  const send = (method, params = {}) => {
    if (lostDebugger) return Promise.reject(lostDebugger);
    return new Promise((res, rej) => { const i = ++id; pending.set(i, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id: i, method, params })); });
  };
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height: 1000, deviceScaleFactor: 1, mobile: false });
  const loaded = new Promise((r) => ws.addEventListener('message', (ev) => { if (JSON.parse(ev.data).method === 'Page.loadEventFired') r(); }));
  await send('Page.navigate', { url: pathToFileURL(path.resolve(board)).href });
  await Promise.race([loaded, lost]);
  // Fonts and photographs first, then a short settle for layout and any key-frame styling.
  await evaluate(`Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))]).then(() => 1)`);
  await sleep(800);
  const panels = await evaluate(`[...document.querySelectorAll('.panel[id]')].map((el) => { const r = el.getBoundingClientRect(); return { id: el.id, x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; })`);
  if (!panels.length) throw new Error('no .panel[id] on the board');
  // Every panel is checked before the first file is written.
  const seen = new Set();
  for (const p of panels) {
    if (!/^[a-z0-9._-]+$/i.test(p.id)) throw new Error(`panel id ${JSON.stringify(p.id)}: letters, digits, dot, dash and underscore only`);
    if (seen.has(p.id.toLowerCase())) throw new Error(`panel id ${p.id} is used twice (ids that differ only in case share one file name)`);
    seen.add(p.id.toLowerCase());
    if (p.w < 1 || p.h < 1) throw new Error(`panel ${p.id} has no size`);
  }
  if (ctx.timedOut) return 2;
  fs.mkdirSync(outDir, { recursive: true });
  for (const p of panels) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: p.x, y: p.y, width: p.w, height: p.h, scale: 1 } });
    fs.writeFileSync(path.join(outDir, `${prefix}-${p.id}.png`), Buffer.from(shot.data, 'base64'));
    console.log(p.id);
  }
  return 0;
});
