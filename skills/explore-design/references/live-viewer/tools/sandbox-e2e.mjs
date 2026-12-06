// sandbox-e2e.mjs (explore-design live-viewer template): end-to-end test of the live viewer and the
// docked sheet inside Lavish's sandbox. Node 22+ (global WebSocket, fetch) and Chrome, found, started,
// timed and cleaned up by tools/chrome-run.mjs (shared with boardshots.mjs).
//
//   node tools/sandbox-e2e.mjs [--url <page>] [--shot <png>] [--report <json>] [--time-limit 180]
//   node tools/sandbox-e2e.mjs --portable <exported.html> [--report <json>] [--time-limit 180]
//
// Without --url it serves the folder above tools/ on a free port and opens tools/sandbox-test.html,
// which frames compare.html with Lavish's exact sandbox flags; then it frames mock-<first>.html on
// its own for the docked sheet, and once more with dock=0&reviewNav=e2e for the framing-page
// protocol (mock-ready, mock-changed, newest pick wins; see shared/mock-live.js). With --url it opens that page (a running Lavish session) and runs
// the viewer checks or the dock checks, whichever the page holds. --portable copies one exported
// file alone into an empty folder and passes only when nothing fails to load and no error fires.
// Every check reads VIEWER_CONFIG, so a project needs no test code of its own. Frames are reached
// through CDP auto-attach (flatten), whether Chrome isolates them or not.
// --portable and --url are two different runs: given together they are a usage error.
// Prints PASS/FAIL per check. Exit 0 all pass, 1 any fail, 2 a usage or setup error, the whole-run
// time limit (seconds, 1 to 86400, default 180: three times the slowest of three measured runs, at
// least 180), or a cleanup that could not end Chrome or remove its temporary profile. A timeout
// prints the partial count. --report is written at the very end, with the exit the tool returns.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool, timeLimitArg } from './chrome-run.mjs';

const TOOLS = path.dirname(fileURLToPath(import.meta.url));
let ROOT = path.dirname(TOOLS);
const argv = process.argv.slice(2);
// Each flag takes one value, given once; anything else is a usage error.
const USAGE = 'usage: node tools/sandbox-e2e.mjs [--url <page>] [--shot <png>] [--report <json>] [--time-limit <s>]\n       node tools/sandbox-e2e.mjs --portable <exported.html> [--report <json>] [--time-limit <s>]';
const args = {};
let usageError = null;
for (let i = 0; i < argv.length && !usageError; i += 2) {
  const [a, v] = [argv[i], argv[i + 1]];
  if (!['--url', '--shot', '--report', '--portable', '--time-limit'].includes(a)) usageError = `unknown argument: ${a}`;
  else if (v === undefined || v.startsWith('--')) usageError = `${a} needs a value`;
  else if (a in args) usageError = `${a} is given twice`;
  else args[a] = v;
}
if (!usageError && '--portable' in args && '--url' in args) usageError = '--portable and --url cannot be used together';
const opt = (n) => args[n] ?? null;
const URL_ARG = opt('--url'), SHOT = opt('--shot'), REPORT = opt('--report'), PORTABLE = opt('--portable');
const W = 1080, H = 700;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
let stopped = false; // set by the time limit: checks still running during shutdown are not reported
const check = (name, ok, seen) => { if (stopped) return; results.push({ name, ok: !!ok, seen }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${seen !== undefined ? '  · ' + (typeof seen === 'string' ? seen : JSON.stringify(seen)) : ''}`); };
class SetupError extends Error {}

// ---------- Static server (no CORS headers, like Lavish and python -m http.server) ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.ico': 'image/x-icon' };
function serve(dir) {
  return new Promise((res) => {
    const srv = http.createServer((req, rsp) => {
      let p;
      try { p = path.resolve(dir, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); } catch { rsp.writeHead(400); rsp.end('bad request'); return; }
      const inside = path.relative(dir, p);
      if (inside.startsWith('..') || path.isAbsolute(inside) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { rsp.writeHead(404); rsp.end('not found'); return; }
      try { if (path.relative(fs.realpathSync(dir), fs.realpathSync(p)).startsWith('..')) { rsp.writeHead(404); rsp.end('not found'); return; } } catch { rsp.writeHead(404); rsp.end('not found'); return; }
      rsp.writeHead(200, { 'content-type': MIME[path.extname(p).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
      fs.createReadStream(p).pipe(rsp);
    });
    srv.listen(0, '127.0.0.1', () => res(srv));
  });
}

// Files of the mocks folder: a failed request or a script error counts only when it is ours.
function ourNames(dir) {
  const s = new Set();
  const walk = (d, depth) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { if (e.name.startsWith('.') || e.name === 'node_modules') continue; const p = path.join(d, e.name); if (e.isDirectory()) { if (depth < 4) walk(p, depth + 1); } else s.add(e.name); } };
  walk(dir, 0);
  return s;
}

// ---------- Chrome + CDP ----------
let ws, server, tmpPortable;
let id = 0;
const pending = new Map();
const contexts = []; // { sessionId, contextId, frameId }
const sessions = new Set([undefined]); // the top page's session and every attached frame's
const failures = []; // { url, error }
const scriptErrors = []; // { url, text }
const reqUrls = new Map();
let BASE = '', OURS = new Set();
// Ours: anything served from the mocks folder. Without --url that is the test's own server; with
// --url, Lavish's artifact routes on the same origin (missing files included), or a known file name.
const ours = (u) => {
  try {
    const x = new URL(u);
    if (!URL_ARG) return !!BASE && u.startsWith(BASE + '/');
    if (x.origin !== new URL(URL_ARG).origin) return false;
    return x.pathname.includes('/artifact/') || OURS.has(decodeURIComponent(x.pathname.split('/').pop()));
  } catch { return false; }
};

function send(method, params = {}, sessionId, ms = 15000) {
  return Promise.race([
    new Promise((res, rej) => { const i = ++id; pending.set(i, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); }),
    sleep(ms).then(() => { throw new Error(`timed out: ${method}`); }),
  ]);
}
async function prepSession(s) {
  await Promise.all([send('Runtime.enable', {}, s).catch(() => {}), send('Network.enable', {}, s).catch(() => {})]);
  await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, s).catch(() => {});
  await send('Runtime.runIfWaitingForDebugger', {}, s).catch(() => {});
}
function onMessage(ev) {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  const p = m.params || {};
  if (m.method === 'Runtime.executionContextCreated' && p.context.auxData?.isDefault) contexts.push({ sessionId: m.sessionId, contextId: p.context.id, frameId: p.context.auxData.frameId });
  else if (m.method === 'Runtime.executionContextDestroyed') { const k = contexts.findIndex((c) => c.contextId === p.executionContextId && c.sessionId === m.sessionId); if (k >= 0) contexts.splice(k, 1); }
  else if (m.method === 'Runtime.executionContextsCleared') { for (let k = contexts.length - 1; k >= 0; k--) if (contexts[k].sessionId === m.sessionId) contexts.splice(k, 1); }
  else if (m.method === 'Target.attachedToTarget') { sessions.add(p.sessionId); prepSession(p.sessionId); }
  else if (m.method === 'Target.detachedFromTarget') sessions.delete(p.sessionId);
  else if (m.method === 'Network.requestWillBeSent') reqUrls.set(`${m.sessionId}|${p.requestId}`, p.request.url);
  else if (m.method === 'Network.responseReceived' && p.response.status >= 400 && !/\/favicon\.ico$/.test(p.response.url) && (ours(p.response.url) || PORTABLE)) failures.push({ url: p.response.url, error: `HTTP ${p.response.status}` });
  else if (m.method === 'Network.loadingFailed') {
    const url = reqUrls.get(`${m.sessionId}|${p.requestId}`) || '?';
    if (!p.canceled && (ours(url) || PORTABLE)) failures.push({ url, error: p.errorText + (p.corsErrorStatus ? ` (CORS ${p.corsErrorStatus.corsError})` : '') + (p.blockedReason ? ` (blocked ${p.blockedReason})` : '') });
  } else if (m.method === 'Runtime.exceptionThrown') {
    const d = p.exceptionDetails, url = d.url || d.stackTrace?.callFrames?.[0]?.url || '';
    if (ours(url) || PORTABLE) scriptErrors.push({ url, text: (d.exception?.description || d.text || '').split('\n')[0] });
  } else if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') {
    const url = p.stackTrace?.callFrames?.[0]?.url || '';
    if (ours(url) || PORTABLE) scriptErrors.push({ url, text: p.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 200) });
  }
}

async function evalIn(pred, expr) {
  for (const c of [...contexts].reverse()) {
    try {
      const r = await send('Runtime.evaluate', { expression: `(${pred}) ? (async () => (${expr}))() : '__skip'`, contextId: c.contextId, returnByValue: true, awaitPromise: true }, c.sessionId, 8000);
      if (r.exceptionDetails) continue;
      if (r.result?.value !== '__skip') return r.result.value;
    } catch {}
  }
  return undefined;
}
async function waitFor(pred, expr, test = (v) => !!v, ms = 8000) {
  const end = Date.now() + ms; let v;
  for (;;) { v = await evalIn(pred, expr); if (v !== undefined && test(v)) return v; if (Date.now() > end) return v; await sleep(150); }
}
// Real key presses reach the focused frame only, and headless Chrome does not move page focus into a
// cross-origin frame on element.focus() alone. So: find the frame whose document matches pred (the
// document the next keys drive), walk the frame tree up to the top page's frame that hosts it, and
// focus that frame's <iframe> element in the top page. This holds for the harness and under --url (a
// host page may hold other frames first), with or without frame isolation: every session's frame tree
// is read, and an isolated frame's root reports its parent. A nested host (the document inside a
// frame inside a frame) gets every frame element on the way focused, outermost first, and each must
// then be the active element of its document. Returns the src of the top page's hosting frame ('top
// page' when the document is the top page itself), or null when no hosting frame was found or the
// focus did not stay on that path; the caller turns null into a failed check, never a guess.
async function focusFrame(pred) {
  let hit = null;
  for (const c of [...contexts].reverse()) {
    try { const r = await send('Runtime.evaluate', { expression: `!!(${pred})`, contextId: c.contextId, returnByValue: true }, c.sessionId, 4000); if (r.result?.value === true) { hit = c; break; } } catch {}
  }
  if (!hit?.frameId) return null;
  const parent = new Map();
  const docSession = new Map(); // frame id -> the session whose document tree holds that frame's document
  let mainId = null;
  for (const sid of sessions) {
    try {
      const { frameTree } = await send('Page.getFrameTree', {}, sid, 4000);
      if (sid === undefined) mainId = frameTree.frame.id;
      docSession.set(frameTree.frame.id, sid);
      const walk = (t) => { if (t.frame.parentId) parent.set(t.frame.id, t.frame.parentId); if (!docSession.has(t.frame.id)) docSession.set(t.frame.id, sid); for (const ch of t.childFrames || []) walk(ch); };
      walk(frameTree);
    } catch {}
  }
  if (!mainId) return null;
  if (hit.frameId === mainId) return 'top page';
  const chain = []; // from the hit document's frame up to the top page's child frame
  for (let f = hit.frameId; f && f !== mainId && chain.length < 32; f = parent.get(f)) chain.push(f);
  if (!chain.length || parent.get(chain[chain.length - 1]) !== mainId) return null;
  try {
    let src = null;
    for (const f of chain.reverse()) {
      const owner = docSession.get(parent.get(f)); // the frame element lives in its parent's document
      const { backendNodeId } = await send('DOM.getFrameOwner', { frameId: f }, owner);
      await send('DOM.focus', { backendNodeId }, owner);
      // Each frame element must now be its document's active element (document.hasFocus() is no
      // proof here: headless Chrome reports the window unfocused until the first key press).
      const { object } = await send('DOM.resolveNode', { backendNodeId }, owner);
      const act = await send('Runtime.callFunctionOn', { objectId: object.objectId, functionDeclaration: 'function () { return this.ownerDocument.activeElement === this; }', returnByValue: true }, owner);
      if (act.result?.value !== true) return null;
      if (src === null) {
        const { node } = await send('DOM.describeNode', { backendNodeId }, owner);
        const a = node.attributes || [];
        src = '(iframe without src)';
        for (let i = 0; i + 1 < a.length; i += 2) if (a[i] === 'src') { src = a[i + 1]; break; }
      }
    }
    return src;
  } catch { return null; }
}
const NO_FRAME = 'could not find the frame hosting the review document, or it did not take focus';
// Optional lists in VIEWER_CONFIG default to empty once, where the config is read.
const lists = (cfg) => { if (cfg) for (const k of ['options', 'states', 'presets']) cfg[k] = Array.isArray(cfg[k]) ? cfg[k] : []; return cfg; };
async function key(k, code, text) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, text, windowsVirtualKeyCode: text ? text.charCodeAt(0) : 27 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: text ? text.charCodeAt(0) : 27 });
}

const IN_VIEWER = `!!window.VIEWER_CONFIG && !!document.querySelector('[data-frame]')`;
const IN_MOCK = `!!window.MockLive && !document.querySelector('[data-frame]')`;
const IN_HARNESS = `location.pathname.endsWith('/tools/sandbox-test.html')`;
const MOCK_STATE = `({ path: location.pathname, file: location.pathname.split('/').pop(), search: location.search, ds: { ...document.documentElement.dataset }, marker: window.__e2e || null, w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth, ready: document.readyState === 'complete' })`;
// Page files may sit in subfolders (sub/page.html): compare the end of the full path.
const isAt = (st, file) => !!st && (st.path === '/' + file || st.path.endsWith('/' + file));
const toDs = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const fitExpr = (scope) => `(() => { const out = []; for (const el of document.querySelectorAll('${scope} input, ${scope} button, ${scope} textarea, ${scope} a, ${scope} select')) { const r = el.getBoundingClientRect(); if (!r.width && !r.height) { if (el.closest('fieldset[disabled]')) continue; out.push('hidden:' + (el.name || el.textContent.trim().slice(0, 20))); continue; } if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) out.push((el.name || el.textContent.trim().slice(0, 20)) + '@' + Math.round(r.right) + 'x' + Math.round(r.bottom)); } return { n: document.querySelectorAll('${scope} input, ${scope} button, ${scope} textarea').length, out, vw: innerWidth, vh: innerHeight }; })()`;
const clickViewer = (name, value) => evalIn(IN_VIEWER, `(() => { const i = document.querySelector('.osh-root input[name="${name}"]${value !== undefined ? `[value="${value}"]` : ''}'); if (!i) return 'missing'; i.click(); return 'ok'; })()`);
const mark = (tag) => evalIn(IN_MOCK, `(window.__e2e = ${JSON.stringify(tag)})`);
const mockState = () => evalIn(IN_MOCK, MOCK_STATE);

// ---------- Viewer checks ----------
async function viewerChecks() {
  const cfg = await evalIn(IN_VIEWER, `JSON.parse(JSON.stringify({ ...VIEWER_CONFIG, pages: VIEWER_CONFIG.pages.map((p) => ({ ...p, files: Object.fromEntries(VIEWER_CONFIG.mocks.map((m) => [m.value, p.file(m.value)])) })) }))`);
  if (!cfg) throw new SetupError('VIEWER_CONFIG not readable in the viewer');
  lists(cfg);
  const recMock = (cfg.mocks.find((m) => m.rec) || cfg.mocks[0]).value;
  const fileOf = (mock, page) => (cfg.pages.find((p) => p.value === page) || cfg.pages[0]).files[mock];
  let cur = { mock: recMock, page: cfg.pages[0].value };
  const applies = (o, mock) => !o.only || o.only.includes(mock);
  const goto = async (mock, page) => {
    if (mock !== cur.mock) await clickViewer('__mock', mock);
    if (page !== cur.page) await clickViewer('__page', page);
    cur = { mock, page };
    return waitFor(IN_MOCK, MOCK_STATE, (s) => s.ready && isAt(s, fileOf(mock, page)), 10000);
  };
  await goto(recMock, cfg.pages[0].value);

  // 1. Really sandboxed.
  const vo = await evalIn(IN_VIEWER, 'self.origin'), mo = await evalIn(IN_MOCK, 'self.origin');
  check('1 viewer and mock run at an opaque origin', vo === 'null' && mo === 'null', { viewer: vo, mock: mo });
  // 2. The open sheet fits 1080x700.
  const fit = await evalIn(IN_VIEWER, fitExpr('.osh-sheet'));
  // Under --url the page sits inside Lavish's own chrome, so its viewport is smaller than the window.
  check('2 every sheet control inside the window', fit && (URL_ARG || (fit.vw === W && fit.vh === H)) && fit.n > 0 && !fit.out.length, fit);
  // 3. Every option and choice applies in place.
  for (const o of cfg.options) {
    const m = applies(o, cur.mock) ? cur.mock : cfg.mocks.find((x) => applies(o, x.value)).value;
    await goto(m, cur.page);
    for (const c of o.choices) {
      const tag = `m-${o.key}-${c.value}`; await mark(tag);
      await clickViewer(o.key, c.value);
      const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ds[toDs(o.key)] === c.value, 4000);
      check(`3 ${o.key}=${c.value} applies in place`, s && s.ds[toDs(o.key)] === c.value && s.marker === tag, s && { value: s.ds[toDs(o.key)], marker: s.marker });
    }
    await clickViewer(o.key, (o.choices.find((c) => c.rec) || o.choices[0]).value);
  }
  // 4. An `only` option is disabled under a mock it excludes.
  for (const o of cfg.options.filter((x) => x.only)) {
    const ex = cfg.mocks.find((m) => !o.only.includes(m.value));
    if (!ex) continue;
    await goto(ex.value, cur.page);
    const dis = await evalIn(IN_VIEWER, `(() => { const r = document.querySelector('.osh-root [data-row="${o.key}"]'); return { disabled: r.disabled, shown: getComputedStyle(r).display !== 'none' }; })()`);
    check(`4 ${o.key} disabled and hidden in the viewer under mock ${ex.value}`, dis && dis.disabled === true && dis.shown === false, dis);
  }
  await goto(recMock, cfg.pages[0].value);
  // 5. States: live ones toggle in place; reload ones change the URL.
  for (const st of cfg.states) {
    const tag = `s-${st.key}`; await mark(tag);
    await clickViewer(st.key);
    if (st.reload) {
      const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready && v.search.includes(`${st.key}=${st.on}`) && v.marker !== tag, 8000);
      check(`5 ${st.key} (read once) reloads with ${st.key}=${st.on}`, s && s.search.includes(`${st.key}=${st.on}`) && s.ds[toDs(st.key)] === st.on, s && { search: s.search });
      await clickViewer(st.key);
      const b = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready && v.search.includes(`${st.key}=${st.off}`), 8000);
      check(`5 ${st.key} back to ${st.off}`, b && b.ds[toDs(st.key)] === st.off, b && b.search);
    } else {
      const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ds[toDs(st.key)] === st.on, 4000);
      check(`5 ${st.key} on in place`, s && s.ds[toDs(st.key)] === st.on && s.marker === tag, s && { v: s.ds[toDs(st.key)], marker: s.marker });
      await clickViewer(st.key);
      const b = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ds[toDs(st.key)] === st.off, 4000);
      check(`5 ${st.key} off in place`, b && b.ds[toDs(st.key)] === st.off && b.marker === tag, b && { v: b.ds[toDs(st.key)], marker: b.marker });
    }
  }
  // 6. Mock and page switches load the expected file and carry the option values: the first option
  // that applies to every mock and has a choice other than the recommended one (none: no value asked).
  const opt6 = cfg.options.find((o) => cfg.mocks.every((m) => applies(o, m.value)) && o.choices.some((c) => !c.rec));
  const nonRec = opt6 && opt6.choices.find((c) => !c.rec);
  if (nonRec) await clickViewer(opt6.key, nonRec.value);
  const plan = [];
  for (const m of cfg.mocks) for (const p of (m.value === cur.mock ? [...cfg.pages].reverse() : cfg.pages)) plan.push([m.value, p.value]);
  plan.push([recMock, cfg.pages[0].value]);
  for (const [m, p] of plan) {
    if (m === cur.mock && p === cur.page) continue; // only real switches reload the frame
    const s = await goto(m, p);
    const want = nonRec ? `${opt6.key}=${nonRec.value}` : '';
    check(`6 mock ${m} page ${p} loads ${fileOf(m, p)} with the values`, s && isAt(s, fileOf(m, p)) && s.search.includes(want) && s.search.includes('dock=0'), s && (s.file + s.search));
  }
  if (nonRec) await clickViewer(opt6.key, (opt6.choices.find((c) => c.rec) || opt6.choices[0]).value);
  // 7 and 15. Width toggle; no sideways scroll at either width.
  await clickViewer('__width', 'phone');
  const ph = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.w === cfg.phoneWidth, 4000);
  check(`7 phone width gives ${cfg.phoneWidth}`, ph && ph.w === cfg.phoneWidth, ph && ph.w);
  check('15 no sideways scroll at phone width', ph && ph.sw <= ph.w, ph && { scrollWidth: ph.sw, innerWidth: ph.w });
  await clickViewer('__width', 'desktop');
  const want = Math.max(W, cfg.designWidth);
  const dt = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.w === want, 4000);
  check(`7 desktop width gives ${want}`, dt && dt.w === want, dt && dt.w);
  check('15 no sideways scroll at desktop width', dt && dt.sw <= dt.w, dt && { scrollWidth: dt.sw, innerWidth: dt.w });
  // 12. Number keys (real key presses). Without the focus they need, no key is sent: it could act
  // in another frame, so only the named failure is reported.
  const second = cfg.mocks[1];
  const focused12 = second ? await focusFrame(IN_VIEWER) : null;
  if (second && focused12 === null) check('12 keys reach the viewer', false, NO_FRAME);
  else if (second) {
    await evalIn(IN_VIEWER, `document.querySelector('.osh-root input[name="__mock"]:checked').focus()`);
    await key('2', 'Digit2', '2');
    const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready && isAt(v, fileOf(second.value, cur.page)), 6000);
    check('12 key 2 loads the second mock', s && isAt(s, fileOf(second.value, cur.page)), s && { file: s.file, focusedFrame: focused12 });
    cur.mock = second.value;
    await evalIn(IN_VIEWER, `(() => { const t = document.querySelector('.osh-root textarea'); t.value = ''; t.focus(); return 1; })()`);
    await key('1', 'Digit1', '1');
    await sleep(800);
    const typed = await evalIn(IN_VIEWER, `document.querySelector('.osh-root textarea').value`);
    const s2 = await mockState();
    check('12 key 1 while typing types and switches nothing', typed === '1' && s2 && isAt(s2, fileOf(second.value, cur.page)), { typed, file: s2 && s2.file });
    await evalIn(IN_VIEWER, `(document.querySelector('.osh-root textarea').value = '', 1)`);
    await goto(recMock, cur.page);
  }
  // 13. Why-notes show for the selected value; the sheet still fits.
  const whyMock = cfg.mocks.find((m) => m.why);
  if (whyMock) { await goto(whyMock.value, cur.page); const t = await evalIn(IN_VIEWER, `document.querySelector('.osh-root [data-row="__mock"] [data-why]').textContent`); check('13 mock why-note shows', t === whyMock.why, t); }
  for (const o of cfg.options) {
    const c = o.choices.find((x) => x.why); if (!c || !applies(o, cur.mock)) continue;
    await clickViewer(o.key, c.value);
    const t = await evalIn(IN_VIEWER, `document.querySelector('.osh-root [data-row="${o.key}"] [data-why]').textContent`);
    check(`13 ${o.key} why-note shows`, t === c.why, t);
  }
  const fit2 = await evalIn(IN_VIEWER, fitExpr('.osh-sheet'));
  check('13 sheet still fits with why-notes showing', fit2 && !fit2.out.length, fit2 && fit2.out);
  // 10. Fonts load in each mock.
  for (const m of cfg.mocks) {
    await goto(m.value, cfg.pages[0].value);
    const f = await evalIn(IN_MOCK, `(async () => { await Promise.all([...document.fonts].map((x) => x.load().catch(() => null))); await document.fonts.ready; return [...document.fonts].map((x) => x.family + ':' + x.status); })()`);
    const bad = (f || []).filter((x) => !x.endsWith(':loaded'));
    check(`10 fonts load in mock ${m.value}`, Array.isArray(f) && !bad.length, f && (f.length ? f : 'no web fonts'));
  }
  // 11. Links on every page of every mock: page links keep the setup inside the frame (and the
  //     viewer's mock and page follow); links to other sites open a new tab.
  for (const m of cfg.mocks) for (const pg of cfg.pages) {
    await goto(m.value, pg.value);
    const ch = cfg.options.find((o) => applies(o, m.value) && o.choices.length > 1);
    let wantVal = null;
    if (ch) { wantVal = ch.choices.find((c) => !c.rec)?.value || ch.choices[1].value; await clickViewer(ch.key, wantVal); await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ds[toDs(ch.key)] === wantVal, 4000); }
    const links = await evalIn(IN_MOCK, `(() => { const here = location.pathname; const inn = [], out = []; for (const a of document.querySelectorAll('a[href]')) { if (a.closest('[data-review-dock]')) continue; const raw = a.getAttribute('href'); if (raw.startsWith('#')) continue; const u = new URL(raw, location.href); if (u.origin === location.origin && /\\.html$/.test(u.pathname)) { if (u.pathname !== here && !inn.some((x) => x.path === u.pathname)) inn.push({ f: u.pathname.split('/').pop(), path: u.pathname }); } else if (/^https?:$/.test(u.protocol)) out.push({ href: u.href, target: a.target }); } return { inn, out }; })()`);
    for (const { f, path: lp } of links?.inn || []) {
      await evalIn(IN_MOCK, `(() => { const a = [...document.querySelectorAll('a[href]')].find((x) => !x.closest('[data-review-dock]') && new URL(x.getAttribute('href'), location.href).pathname === ${JSON.stringify(lp)}); a.click(); return 1; })()`);
      const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready && v.path === lp, 8000);
      const tgt = cfg.pages.find((p) => lp === '/' + p.files[m.value] || lp.endsWith('/' + p.files[m.value]));
      const vs = tgt ? await waitFor(IN_VIEWER, `document.querySelector('.osh-root input[name="__page"]:checked')?.value`, (v) => v === tgt.value, 3000) : null;
      check(`11 mock ${m.value} ${pg.value}: link to ${f} keeps the setup${tgt ? ' and the viewer follows' : ''}`, s && s.path === lp && (!ch || s.ds[toDs(ch.key)] === wantVal) && s.ds.dock === '0' && (!tgt || vs === tgt.value), s && { file: s.file, value: ch && s.ds[toDs(ch.key)], dock: s.ds.dock, viewerPage: vs });
      // Back to the page under test with exactly one frame load, built from the viewer's current
      // state: send the page's radio when there is a page row, else the checked mock (one-page
      // viewers have no page row). The mock then reports its page back.
      await evalIn(IN_VIEWER, `(() => { const pr = document.querySelector('.osh-root input[name="__page"][value="${pg.value}"]'); const el = pr || document.querySelector('.osh-root input[name="__mock"]:checked'); if (pr) pr.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); return 1; })()`);
      cur = { mock: m.value, page: pg.value };
      const back = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready && isAt(v, fileOf(m.value, pg.value)), 8000);
      if (!back || !isAt(back, fileOf(m.value, pg.value))) { check(`11 mock ${m.value} ${pg.value}: return after following ${f}`, false, back && back.path); break; }
    }
    const badOut = (links?.out || []).filter((l) => l.target !== '_blank');
    check(`11 mock ${m.value} ${pg.value}: outside links open a new tab`, links && !badOut.length, links ? { outside: links.out.length, wrong: badOut } : 'no links read');
    if (ch) await clickViewer(ch.key, (ch.choices.find((c) => c.rec) || ch.choices[0]).value);
  }
  // 16. Presets set several options at once, in place.
  for (const p of cfg.presets || []) {
    const tag = `p-${p.id}`; await mark(tag);
    await evalIn(IN_VIEWER, `(document.querySelector('.osh-root [data-osh-preset="${p.id}"]').click(), 1)`);
    const want = Object.fromEntries(cfg.options.filter((o) => applies(o, cur.mock)).map((o) => [o.key, p.values === 'rec' ? (o.choices.find((c) => c.rec) || o.choices[0]).value : p.values === 'start' ? (o.start || (o.choices.find((c) => c.rec) || o.choices[0]).value) : p.values?.[o.key]]).filter(([, v]) => v !== undefined));
    const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => Object.entries(want).every(([k, v2]) => v.ds[toDs(k)] === v2), 4000);
    check(`16 preset ${p.id} applies in place`, s && Object.entries(want).every(([k, v2]) => s.ds[toDs(k)] === v2) && s.marker === tag, s && { want, marker: s.marker });
  }
  for (const o of cfg.options) if (applies(o, cur.mock)) await clickViewer(o.key, (o.choices.find((c) => c.rec) || o.choices[0]).value);
  await goto(recMock, cfg.pages[0].value);
  // 8. Esc closes the sheet; the pill reopens it. Without the focus Esc needs, the sequence is skipped
  // (as in 12) and only the named failure is reported.
  const focused8 = await focusFrame(IN_VIEWER);
  if (focused8 === null) check('8 keys reach the viewer', false, NO_FRAME);
  else {
    await evalIn(IN_VIEWER, `document.querySelector('.osh-root input[name="__mock"]:checked').focus()`);
    await key('Escape', 'Escape');
    const closed = await waitFor(IN_VIEWER, `({ open: document.querySelector('.osh-sheet').open, pill: getComputedStyle(document.querySelector('.osh-pill')).display })`, (v) => !v.open, 3000);
    check('8 Esc closes the sheet', closed && !closed.open && closed.pill !== 'none', closed && { ...closed, focusedFrame: focused8 });
    await evalIn(IN_VIEWER, `(document.querySelector('.osh-pill').click(), 1)`);
    const reopened = await evalIn(IN_VIEWER, `document.querySelector('.osh-sheet').open`);
    check('8 the pill reopens it', reopened === true, reopened);
  }
  // 9. Queue without Lavish shows the fallback.
  const st = await evalIn(IN_VIEWER, `(async () => { if (window.lavish) return 'lavish present'; document.querySelector('.osh-form').requestSubmit(); await new Promise((r) => setTimeout(r, 200)); return document.querySelector('[data-osh-status]').textContent; })()`);
  check('9 queue without Lavish shows the copy fallback', st === 'lavish present' || /not running/.test(st || ''), st);
  await evalIn(IN_VIEWER, `(document.querySelector('[data-osh-status]').textContent = '', 1)`);
  return cfg;
}

// ---------- Dock checks (one mock opened on its own) ----------
async function dockChecks(cfg, dockZeroUrl) {
  const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready, 10000);
  if (!s) throw new SetupError('the mock never loaded for the dock checks');
  cfg = lists(cfg || await evalIn(IN_MOCK, `JSON.parse(JSON.stringify(VIEWER_CONFIG))`));
  const mock = await evalIn(IN_MOCK, 'MockLive.mock');
  const o0 = await evalIn(IN_MOCK, 'self.origin');
  check('14 dock: the mock runs at an opaque origin', o0 === 'null', o0);
  const pill = await waitFor(IN_MOCK, `(() => { const p = document.querySelector('.osh-root[data-host="dock"] .osh-pill'); if (!p) return null; const r = p.getBoundingClientRect(); return { w: r.width, open: document.querySelector('.osh-sheet').open }; })()`, (v) => v, 4000);
  check('14 dock: the pill shows and the sheet starts closed', pill && pill.w > 0 && pill.open === false, pill);
  await evalIn(IN_MOCK, `(document.querySelector('.osh-pill').click(), 1)`);
  const applies = (o) => !o.only || o.only.includes(mock);
  for (const o of cfg.options) {
    if (!applies(o)) {
      // Shown (dimmed) and compact in the dock: every visible choice chip of the row is at most 24 px
      // tall (the dock CSS sets 20 px) and shorter than the shortest visible chip of an enabled row.
      // Compared on the measured (unrounded) heights; rounded only for the printed values. A dock always
      // has an enabled row to compare with (its Verdict row), even when no option applies to this mock.
      const dis = await evalIn(IN_MOCK, `(() => { const r = document.querySelector('.osh-root [data-row="${o.key}"]'); const hs = (rows) => rows.flatMap((x) => [...x.querySelectorAll('.osh-segs span')]).map((e) => e.getBoundingClientRect().height).filter((h) => h > 0); const mine = hs([r]); const on = hs([...document.querySelectorAll('.osh-root fieldset.osh-row:not([disabled])')]); return { disabled: r.disabled, h: r.getBoundingClientRect().height, disabledMax: mine.length ? Math.max(...mine) : 0, enabledMin: on.length ? Math.min(...on) : null }; })()`);
      const BOUND = 24, r1 = (x) => (x === null ? null : Math.round(x * 100) / 100);
      check(`14 dock: ${o.key} disabled under mock ${mock}, shown and compact`, dis && dis.disabled === true && dis.h > 0 && dis.disabledMax > 0 && dis.disabledMax <= BOUND && (dis.enabledMin === null || dis.disabledMax < dis.enabledMin), dis && { disabled: dis.disabled, h: r1(dis.h), disabledMax: r1(dis.disabledMax), enabledMin: r1(dis.enabledMin), bound: BOUND });
      continue;
    }
    for (const c of o.choices) {
      const tag = `d-${o.key}-${c.value}`; await mark(tag);
      await evalIn(IN_MOCK, `(document.querySelector('.osh-root input[name="${o.key}"][value="${c.value}"]').click(), 1)`);
      const v = await waitFor(IN_MOCK, MOCK_STATE, (x) => x.ds[toDs(o.key)] === c.value, 3000);
      check(`14 dock: ${o.key}=${c.value} applies in place`, v && v.ds[toDs(o.key)] === c.value && v.marker === tag, v && { value: v.ds[toDs(o.key)], marker: v.marker });
    }
  }
  for (const p of cfg.presets || []) {
    const tag = `dp-${p.id}`; await mark(tag);
    await evalIn(IN_MOCK, `(document.querySelector('.osh-root [data-osh-preset="${p.id}"]').click(), 1)`);
    const want = Object.fromEntries(cfg.options.filter(applies).map((o) => [o.key, p.values === 'rec' ? (o.choices.find((c) => c.rec) || o.choices[0]).value : p.values === 'start' ? (o.start || (o.choices.find((c) => c.rec) || o.choices[0]).value) : p.values?.[o.key]]).filter(([, v]) => v !== undefined));
    const v = await waitFor(IN_MOCK, MOCK_STATE, (x) => Object.entries(want).every(([k, v2]) => x.ds[toDs(k)] === v2), 3000);
    check(`16 dock: preset ${p.id} applies in place`, v && Object.entries(want).every(([k, v2]) => v.ds[toDs(k)] === v2) && v.marker === tag, v && { want, marker: v.marker });
  }
  const form = await evalIn(IN_MOCK, `(() => { const vis = (el) => { if (!el) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5; }; const verdicts = [...document.querySelectorAll('.osh-root input[name="__verdict"]')]; return { note: vis(document.querySelector('.osh-root textarea')), verdict: verdicts.length === 2 && verdicts.every((v) => vis(v)), queue: vis(document.querySelector('.osh-root [data-osh-queue]')), label: document.querySelector('.osh-root [data-osh-queue]')?.textContent || null }; })()`);
  check('14 dock: note, verdict and queue button inside the window', form && form.note && form.verdict && form.queue && /final pick/i.test(form.label || ''), form);
  const fit = await evalIn(IN_MOCK, fitExpr('.osh-sheet'));
  check('14 dock: every sheet control inside the window', fit && fit.n > 0 && !fit.out.length, fit);
  // A change made by the mock itself (its own control calls MockLive.set) shows in the sheet.
  const sync = cfg.states.find((x) => !x.reload);
  if (sync) {
    await evalIn(IN_MOCK, `(MockLive.set(${JSON.stringify(sync.key)}, ${JSON.stringify(sync.on)}), 1)`);
    const on = await waitFor(IN_MOCK, `document.querySelector('.osh-root input[name="${sync.key}"]')?.checked`, (v) => v === true, 3000);
    await evalIn(IN_MOCK, `(MockLive.set(${JSON.stringify(sync.key)}, ${JSON.stringify(sync.off)}), 1)`);
    const off = await waitFor(IN_MOCK, `document.querySelector('.osh-root input[name="${sync.key}"]')?.checked`, (v) => v === false, 3000);
    check(`14 dock: ${sync.key} set by the mock itself shows in the sheet`, on === true && off === false, { on, off });
  }
  // A click outside the open sheet closes it and leaves focus where the click put it.
  await evalIn(IN_MOCK, `(document.querySelector('.osh-sheet').open || document.querySelector('.osh-pill').click(), 1)`);
  const outside = await evalIn(IN_MOCK, `(async () => { const was = document.querySelector('.osh-sheet').open; document.body.dispatchEvent(new MouseEvent('click', { bubbles: true })); await new Promise((r) => setTimeout(r, 100)); return { was, open: document.querySelector('.osh-sheet').open, pillFocused: document.activeElement === document.querySelector('.osh-pill') }; })()`);
  check('14 dock: a click outside closes the sheet', outside && outside.was === true && outside.open === false && outside.pillFocused === false, outside);
  await evalIn(IN_MOCK, `(document.querySelector('.osh-pill').click(), 1)`);
  const sw = await mockState();
  check('15 dock: no sideways scroll at 1080', sw && sw.sw <= sw.w, sw && { scrollWidth: sw.sw, innerWidth: sw.w });
  // A read-once state reloads the docked page and keeps every parameter it was opened with
  // (Lavish's revision and load token; the harness adds keep=1 to stand in for them).
  const ro = cfg.states.find((x) => x.reload);
  if (ro) {
    const before = await mockState();
    const keys = new Set([...cfg.options.map((o) => o.key), ...cfg.states.map((x) => x.key)]);
    const kept = [...new URLSearchParams(before?.search || '')].filter(([k]) => !keys.has(k));
    await evalIn(IN_MOCK, `(document.querySelector('.osh-root input[name="${ro.key}"]').click(), 1)`);
    const r = await waitFor(IN_MOCK, MOCK_STATE, (x) => x.ready && x.search.includes(`${ro.key}=${ro.on}`), 10000);
    const after = new URLSearchParams(r?.search || '');
    check(`14 dock: ${ro.key} reloads the page and keeps its own parameters`, r && r.ds[toDs(ro.key)] === ro.on && kept.length > 0 && kept.every(([k, v]) => after.get(k) === v), r && { kept: kept.map(([k]) => k), search: r.search.slice(0, 160) });
    await evalIn(IN_MOCK, `(document.querySelector('.osh-pill')?.click(), document.querySelector('.osh-root input[name="${ro.key}"]').click(), 1)`);
    const back = await waitFor(IN_MOCK, MOCK_STATE, (x) => x.ready && x.search.includes(`${ro.key}=${ro.off}`), 10000);
    check(`14 dock: ${ro.key} back to ${ro.off} keeps them too`, back && back.ds[toDs(ro.key)] === ro.off && kept.every(([k, v]) => new URLSearchParams(back.search).get(k) === v), back && back.search.slice(0, 160));
  }
  if (dockZeroUrl) {
    await send('Page.navigate', { url: dockZeroUrl });
    const z = await waitFor(IN_MOCK, `({ ready: document.readyState === 'complete', sheet: !!document.querySelector('.osh-root'), dock: document.documentElement.dataset.dock })`, (v) => v.ready && v.dock === '0', 8000);
    check('14 dock: with ?dock=0 no sheet exists', z && z.dock === '0' && z.sheet === false, z);
  }
}

// ---------- Framing-page protocol (one mock framed by the harness with dock=0) ----------
async function frameChecks(cfg, url) {
  await send('Page.navigate', { url });
  const s = await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready, 10000);
  if (!s) throw new SetupError('the mock never loaded for the framing checks');
  const msgs = await waitFor(IN_HARNESS, `JSON.parse(JSON.stringify(window.__got || []))`, (v) => v.some((m) => m.type === 'mock-ready'), 5000) || [];
  const ready = msgs.find((m) => m.type === 'mock-ready');
  const hs = await evalIn(IN_MOCK, `typeof MockLive.handshake === 'function' ? MockLive.handshake() : null`);
  if (hs && hs.called) check('17 frame: with reviewNav the page announces mock-ready after MockLive.homeReady()', !!ready && ready.nav === 'e2e' && !msgs.some((m) => m.type === 'mock-nav'), { messages: msgs.map((m) => m.type), handshake: hs });
  else console.log('note: 17 this page does not call MockLive.homeReady(), so it never announces mock-ready under reviewNav; fine unless a framing page waits on it');
  const k = cfg.states.find((x) => !x.reload) || null;
  if (!k) return;
  await evalIn(IN_MOCK, `(MockLive.set(${JSON.stringify(k.key)}, ${JSON.stringify(k.on)}), 1)`);
  const changed = (await waitFor(IN_HARNESS, `JSON.parse(JSON.stringify(window.__got || []))`, (v) => v.some((m) => m.type === 'mock-changed'), 3000) || []).find((m) => m.type === 'mock-changed');
  check(`17 frame: ${k.key} set inside the page is reported with its time`, changed && changed.values?.[k.key] === k.on && typeof changed.at?.[k.key] === 'number' && changed.nav === 'e2e', changed);
  const post = (at) => evalIn(IN_HARNESS, `(document.querySelector('iframe').contentWindow.postMessage({ type: 'mock-set', nav: 'e2e', values: { ${JSON.stringify(k.key)}: ${JSON.stringify(k.off)} }, at: { ${JSON.stringify(k.key)}: ${at} } }, '*'), 1)`);
  await post(1);
  await sleep(300);
  const kept = await evalIn(IN_MOCK, `document.documentElement.dataset[${JSON.stringify(toDs(k.key))}]`);
  check(`17 frame: an older pick from the framing page does not overwrite ${k.key}`, kept === k.on, kept);
  await post('Date.now() + 60000');
  const took = await waitFor(IN_MOCK, `document.documentElement.dataset[${JSON.stringify(toDs(k.key))}]`, (v) => v === k.off, 3000);
  check(`17 frame: a newer pick from the framing page applies`, took === k.off, took);
}

// ---------- Main ----------
const count = () => `${results.filter((r) => r.ok).length}/${results.length} checks passed`;
const LIMIT_S = usageError ? null : timeLimitArg(argv, 180);
// A usage error is reported and the run never starts (exit 2): chrome-run's exit path stays the only exit.
if (usageError || LIMIT_S === null) { console.error(`${usageError || '--time-limit takes whole seconds from 1 to 86400'}\n${USAGE}`); process.exitCode = 2; }
else runTool({ name: 'sandbox-e2e', limitMs: LIMIT_S * 1000, profilePrefix: 'live-viewer-e2e' }, async (ctx) => {
  ctx.onTimeout(() => { stopped = true; console.log(`${count()} (stopped by the time limit)`); });
  // Written once, after cleanup and the time limit are settled, with the exit the tool returns; a
  // failed write makes the exit 2 (the hook's return value is never used).
  if (REPORT) ctx.onExit((exit) => {
    try { fs.writeFileSync(REPORT, JSON.stringify({ when: new Date().toISOString(), url: URL_ARG || BASE, exit, timedOut: ctx.timedOut, results, failures, scriptErrors }, null, 1)); }
    catch (e) { throw new Error(`could not write the report: ${e.message}`); }
  });
  let code = 0;
  try {
    if (PORTABLE) {
      if (!fs.existsSync(PORTABLE)) throw new SetupError(`--portable: ${PORTABLE} not found`);
      tmpPortable = ctx.tempDir('live-viewer-portable');
      fs.copyFileSync(PORTABLE, path.join(tmpPortable, 'page.html'));
      ROOT = tmpPortable;
    }
    OURS = ourNames(ROOT);
    if (!URL_ARG) { server = await serve(ROOT); ctx.onShutdown(() => new Promise((done, fail) => { server.closeAllConnections(); server.close((e) => (e ? fail(e) : done())); })); BASE = `http://127.0.0.1:${server.address().port}`; }
    const { port } = await ctx.launch({ width: W, height: H });
    const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = list.find((t) => t.type === 'page');
    if (!page) throw new SetupError('no page target');
    ws = new WebSocket(page.webSocketDebuggerUrl);
    ctx.onShutdown(() => ws.close());
    await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', () => j(new SetupError('debugger connection failed')), { once: true }); });
    ws.addEventListener('message', onMessage);
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });

    if (PORTABLE) {
      await send('Page.navigate', { url: `${BASE}/page.html` });
      await sleep(4000);
      check('portable: every request loads', !failures.length, failures);
      check('portable: no script error', !scriptErrors.length, scriptErrors);
    } else {
      if (URL_ARG) OURS = ourNames(ROOT);
      const start = URL_ARG || `${BASE}/tools/sandbox-test.html`;
      await send('Page.navigate', { url: start });
      // The viewer wins whenever it exists (its framed mock also matches IN_MOCK); a mock alone
      // counts only once it has finished loading with no viewer around it.
      let hasViewer = null;
      for (const end = Date.now() + 15000; Date.now() < end && !hasViewer;) {
        if (await evalIn(IN_VIEWER, `'viewer'`)) hasViewer = 'viewer';
        else if (await evalIn(IN_MOCK, `document.readyState === 'complete' ? 'mock' : undefined`)) { await sleep(1000); hasViewer = (await evalIn(IN_VIEWER, `'viewer'`)) || 'mock'; }
        else await sleep(200);
      }
      if (!hasViewer) throw new SetupError('neither the viewer (VIEWER_CONFIG and a frame) nor a mock (MockLive) appeared');
      if (URL_ARG) console.log('note: under --url the checks run inside Lavish\'s frame at DOM level; they do not prove the owner can click through Lavish\'s own UI (its layout gate may still be showing). The owner step proves that.');
      let cfg = null;
      if (hasViewer === 'viewer') {
        await waitFor(IN_MOCK, MOCK_STATE, (v) => v.ready, 15000);
        cfg = await viewerChecks();
        if (SHOT) { await sleep(500); const shot = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(SHOT, Buffer.from(shot.data, 'base64')); console.log(`shot: ${SHOT}`); }
        if (!URL_ARG) {
          const first = cfg.pages[0].files[(cfg.mocks.find((m) => m.rec) || cfg.mocks[0]).value];
          await send('Page.navigate', { url: `${BASE}/tools/sandbox-test.html?src=../${encodeURIComponent(first + '?keep=1')}` });
          await dockChecks(cfg, `${BASE}/tools/sandbox-test.html?src=../${encodeURIComponent(first + '?dock=0')}`);
          await frameChecks(cfg, `${BASE}/tools/sandbox-test.html?src=../${encodeURIComponent(first + '?dock=0&reviewNav=e2e')}`);
        }
      } else {
        await dockChecks(null, null);
        if (SHOT) { const shot = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(SHOT, Buffer.from(shot.data, 'base64')); console.log(`shot: ${SHOT}`); }
      }
      check('0 no request failed and no script error in the mocks folder', !failures.length && !scriptErrors.length, { failures, scriptErrors });
    }
    code = results.every((r) => r.ok) ? 0 : 1;
  } catch (e) {
    if (ctx.timedOut) return 2;
    console.error(`SETUP ERROR: ${e.message}`);
    if (failures.length || scriptErrors.length) console.error(JSON.stringify({ failures, scriptErrors }, null, 1));
    code = 2;
  }
  if (ctx.timedOut) return 2;
  console.log(`${count()}${code === 2 ? ' (setup error)' : ''}`);
  return code;
});
