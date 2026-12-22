// window-check.mjs (explore-design live-viewer template; Node 22+, built-ins only, Chrome over CDP).
// Opens one page at the review window sizes and lists what is worth a look before the owner sees it:
// photographs showing under half of themselves, text over text, text within 12px of a side, sideways
// scroll, and pictures that did not load. Options: the usage line below.
//
// Writes to <dir>: <page>-<width>x<height>.png (window-high screenshots), <page>-crops.png (each listed
// photograph: the part shown, and where it sits in the whole) and <page>.txt (the list).
// It lists, it never judges: a good crop and a bad one score the same. It sees one state per run (open
// others with --click, ?query or #hash) and nothing in the middle of a transition.
// A file is served from --root (default: the folder above tools/ when the page is inside it, else the
// page's own folder) with dock=0, so review controls stay hidden; a URL is opened as given.
// Exit 0 when the run finished, whatever it listed; 2 on a setup error or the time limit.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTool, timeLimitArg } from './chrome-run.mjs';

const SIZES = '390x844,1028x700,1440x900,1778x1000,1920x1080';
const SHARE = 50, SIDE = 12, MAX_SHOTS = 12;
const usage = 'usage: node tools/window-check.mjs <page.html | http URL> --out <dir> [--root <dir>] [--sizes 390x844,...] [--click <selector>]... [--time-limit 120]';
const argv = process.argv.slice(2);
const opts = { '--out': [], '--root': [], '--sizes': [], '--click': [], '--time-limit': [] };
const pages = [];
let bad = false;
for (let i = 0; i < argv.length; i++) {
  if (!argv[i].startsWith('--')) pages.push(argv[i]);
  else if (opts[argv[i]] && argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) opts[argv[i]].push(argv[++i]);
  else bad = true;
}
const one = (f) => opts[f][0];
const limitS = timeLimitArg(argv, 120);
const sizes = (one('--sizes') ?? SIZES).split(',').map((s) => /^([1-9]\d{2,3})x([1-9]\d{2,3})$/.exec(s)?.slice(1).map(Number));
const isUrl = /^https?:\/\//.test(pages[0] ?? '');
const [, filePart, suffix] = /^([^?#]*)(.*)$/.exec(pages[0] ?? '');
const file = path.resolve(filePart);
const above = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inside = (dir, p) => p.startsWith(dir + path.sep);
const root = one('--root') ? path.resolve(one('--root')) : inside(above, file) ? above : path.dirname(file);
const problem = bad || pages.length !== 1 || !one('--out') || limitS === null || sizes.some((s) => !s)
  || Object.entries(opts).some(([f, v]) => f !== '--click' && v.length > 1) ? usage
  : isUrl ? null
  : !fs.existsSync(file) ? `page not found: ${file}`
  : !inside(root, file) ? `the page is outside --root ${root}` : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

// Everything below runs in the page. W and H are the asked-for window, never innerWidth: a phone
// window zooms out to fit a page that is too wide, which would hide the overflow.
const inPage = (W, H, SIDE) => {
  const up = (e, fn) => { for (let n = e; n && n.nodeType === 1; n = n.parentElement) if (fn(n, getComputedStyle(n))) return true; return false; };
  // Hidden for good, not faded: a section waiting for its reveal still counts.
  const hidden = (e) => up(e, (n, c) => c.display === 'none' || c.visibility === 'hidden' || (/absolute|fixed/.test(c.position) && (c.clip !== 'auto' || (n.offsetWidth <= 2 && n.offsetHeight <= 2))));
  const faded = (e) => { let o = 1; return up(e, (n, c) => (o *= +c.opacity) < 0.3); };
  const label = (e) => { const s = e.closest('[id]'); return `${s ? `#${s.id} ` : ''}${e.tagName.toLowerCase()}${e.classList[0] ? `.${e.classList[0]}` : ''}`; };
  const lines = () => {
    const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const t = walk.currentNode, e = t.parentElement;
      if (!t.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(e.tagName) || hidden(e)) continue;
      const r = document.createRange(); r.selectNodeContents(t);
      const text = `${label(e)} "${t.data.trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
      for (const q of r.getClientRects()) if (q.width > 4 && q.height > 4) out.push({ e, text, l: q.left, r: q.right, t: q.top, b: q.bottom });
    }
    return out;
  };
  // The part of a picture on show: its drawn size and place in the box, cut by the box and by clipping
  // parents. A parent that scrolls does not cut it: the visitor can reach the rest.
  const picture = (e, key, src, nw, nh, fit, position) => {
    const b = e.getBoundingClientRect();
    if (b.width < 120 || b.height < 80 || hidden(e)) return null;
    const fw = b.width / nw, fh = b.height / nh;
    const s = { cover: Math.max(fw, fh), contain: Math.min(fw, fh), none: 1, 'scale-down': Math.min(1, fw, fh) }[fit], dw = s ? nw * s : b.width, dh = s ? nh * s : b.height;
    // A position is "50% 20px" or "calc(50% + 20px) 0%": percentages are of the room left over.
    const at = position.match(/calc\([^)]*\)|\S+/g).map((v, i) => [...v.matchAll(/([+-] )?(-?[\d.]+)(%|px)/g)].reduce((sum, [, sign, n, unit]) => sum + (sign === '- ' ? -n : +n) * (unit === '%' ? (i ? b.height - dh : b.width - dw) / 100 : 1), 0));
    const L = b.left + at[0], T = b.top + at[1];
    let l = Math.max(b.left, L), r = Math.min(b.right, L + dw), t = Math.max(b.top, T), m = Math.min(b.bottom, T + dh);
    up(e.parentElement, (p, c) => {
      if (p === document.body || p === document.documentElement) return true;
      const q = p.getBoundingClientRect();
      if (/hidden|clip/.test(c.overflowX)) { l = Math.max(l, q.left); r = Math.min(r, q.right); }
      if (/hidden|clip/.test(c.overflowY)) { t = Math.max(t, q.top); m = Math.min(m, q.bottom); }
      return false;
    });
    const vw = r - l, vh = m - t;
    if (vw < 40 || vh < 40) return null;
    return { key, src, share: Math.round(vw * vh / (dw * dh) * 10000) / 100, dw, dh, x: l - L, y: t - T, vw, vh };
  };
  return {
    async pictures() {
      const list = [], missing = [], jobs = [];
      const natural = (src) => new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; setTimeout(() => res(null), 5000); });
      // One computed list per layer: commas inside brackets or quotes do not separate layers.
      const layers = (v) => v.match(/(?:[^,(]|\((?:[^()"]|"[^"]*"|\([^()]*\))*\))+/g).map((x) => x.trim());
      [...document.images].forEach((i, n) => {
        const c = getComputedStyle(i), src = i.currentSrc || i.src, set = (i.closest('picture') ?? i).outerHTML;
        // "-1200" is a size, not a name, only when the page's own srcset says so ("photo-1200.webp 1200w").
        const name = src.split('/').pop().slice(-80).replace(/-(\d+)(\.\w+)$/, (all, width, ext) => (set.includes(`${all} ${width}w`) ? ext : all));
        if (i.naturalWidth) list.push(picture(i, `${name} in ${label(i)} [${n}]`, src, i.naturalWidth, i.naturalHeight, c.objectFit, c.objectPosition));
        else if (src && !hidden(i)) missing.push(src);
      });
      document.querySelectorAll('body, body *').forEach((e, n) => {
        const c = getComputedStyle(e), of = (v, i) => { const all = layers(v); return all[i % all.length]; };
        if (c.backgroundImage.includes('url(')) layers(c.backgroundImage).forEach((layer, k) => {
          const src = /^url\("(.+)"\)$/.exec(layer)?.[1];
          if (src && of(c.backgroundSize, k) === 'cover') jobs.push(natural(src).then((i) => (i ? list.push(picture(e, `${src.split('/').pop().slice(-80)} in ${label(e)} [${n}/${k}]`, src, i.naturalWidth || 1, i.naturalHeight || 1, 'cover', of(c.backgroundPosition, k))) : missing.push(src))));
        });
      });
      await Promise.all(jobs);
      return { list: list.filter(Boolean), missing };
    },
    sides: () => lines().filter((q) => q.b + scrollY > 0 && q.r > 0 && q.l < W && Math.min(q.l, W - q.r) < SIDE)
      .map((q) => [q.text, `${Math.round(Math.min(q.l, W - q.r))}px`]),
    overlaps() {
      const opaque = (e) => { const c = getComputedStyle(e), a = /rgba\(.*, ([\d.]+)\)/.exec(c.backgroundColor); return (a ? +a[1] : 1) > 0.85 || /IMG|VIDEO|CANVAS/.test(e.tagName) || c.backgroundImage.includes('url('); };
      // Only the middle of each line counts, so tight line spacing is not an overlap.
      const seen = lines().filter((q) => q.b > 0 && q.t < H && !faded(q.e)).map((q) => { const mid = (q.t + q.b) / 2, h = parseFloat(getComputedStyle(q.e).fontSize) * 0.36; return { ...q, t: mid - h, b: mid + h }; });
      const out = [];
      seen.forEach((a, i) => seen.slice(i + 1).forEach((b) => {
        const l = Math.max(a.l, b.l), r = Math.min(a.r, b.r), t = Math.max(a.t, b.t), m = Math.min(a.b, b.b);
        if (a.e === b.e || r - l < 4 || m - t < 3) return;
        const stack = document.elementsFromPoint((l + r) / 2, (t + m) / 2), ia = stack.indexOf(a.e), ib = stack.indexOf(b.e);
        if (ia >= 0 && ib >= 0 && !stack.slice(Math.min(ia, ib), Math.max(ia, ib)).some(opaque)) out.push(`${a.text} | ${b.text}`);
      }));
      return out;
    },
  };
};

const TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', avif: 'image/avif', gif: 'image/gif', woff2: 'font/woff2', woff: 'font/woff' };
const serve = async (ctx) => {
  const server = http.createServer((q, r) => {
    let p = null;
    try { p = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); } catch {}
    fs.readFile(p && inside(root, p) ? p : root, (e, body) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(p ?? '').slice(1)] || 'application/octet-stream' }); r.end(e ? '' : body); });
  });
  await new Promise((r, j) => { server.once('error', j); server.listen(0, '127.0.0.1', r); });
  ctx.onShutdown(() => { server.closeAllConnections(); server.close(); });
  const [, query, hash] = /^(\??[^#]*)(.*)$/.exec(suffix);
  return `http://127.0.0.1:${server.address().port}/${path.relative(root, file).split(path.sep).map(encodeURIComponent).join('/')}${query ? `${query}&` : '?'}dock=0${hash}`;
};

if (problem) { console.error(problem); process.exitCode = 2; }
else runTool({ name: 'window-check', limitMs: limitS * 1000 }, async (ctx) => {
  const url = isUrl ? pages[0] : await serve(ctx);
  const { port } = await ctx.launch({ width: 1440, height: 900, extraArgs: ['--hide-scrollbars', '--disable-features=LocalNetworkAccessChecks'] }); // the crops sheet is a blank page that loads local pictures
  const target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  ctx.onShutdown(() => ws.close());
  await new Promise((r, j) => { ws.addEventListener('open', r, { once: true }); ws.addEventListener('error', () => j(new Error('debugger connection failed')), { once: true }); });
  let id = 0, loaded = () => {};
  const pending = new Map(), busy = new Set(); // busy: frames still loading
  ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.method === 'Page.loadEventFired') loaded(); if (m.method === 'Page.frameStartedLoading') busy.add(m.params.frameId); if (m.method === 'Page.frameStoppedLoading') busy.delete(m.params.frameId); pending.get(m.id)?.(m); pending.delete(m.id); });
  ws.addEventListener('close', () => { for (const done of pending.values()) done({ error: { message: 'the debugger connection closed' } }); });
  const send = (method, params = {}) => new Promise((res, rej) => { pending.set(++id, (m) => (m.error ? rej(new Error(`${method}: ${m.error.message}`)) : res(m.result))); ws.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const size = (width, height) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  const within = (work, what) => Promise.race([work, sleep(20000).then(() => { throw new Error(`${what} did not finish loading in 20 s`); })]);
  const open = (to) => { const done = new Promise((r) => { loaded = r; }); return within(send('Page.navigate', { url: to }).then((r) => { if (r.errorText) throw new Error(`${to}: ${r.errorText}`); return done; }), to); };
  // A plain page of pictures, saved as one image.
  const sheet = async (name, width, html) => {
    await size(width, 800); await open('about:blank');
    await run(`document.body.style.cssText = 'margin:12px;background:#ddd;font:14px sans-serif'; document.body.innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map((i) => i.decode().catch(() => 0))).then(() => 1)`);
    const broken = await run('[...document.images].filter((i) => !i.naturalWidth).length'); if (broken) notes.push(`${name}.png: ${broken} pictures did not load into the sheet`);
    const height = await run('Math.ceil(document.documentElement.getBoundingClientRect().height)');
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 } });
    fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from(shot.data, 'base64'));
  };
  const out = path.resolve(one('--out')), notes = [];
  const base = (isUrl ? new URL(url).pathname : path.relative(root, file)).replace(/\.html$/, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home';
  fs.mkdirSync(out, { recursive: true });
  await send('Page.enable');
  const found = { photo: new Map(), overlap: new Map(), side: new Map(), scroll: new Map(), missing: new Map() };
  const add = (kind, key, at, value, data) => { const g = found[kind].get(key) ?? { at: new Map() }; if (!g.at.has(at)) g.at.set(at, value); if (data && !(g.data?.share <= data.share)) g.data = data; found[kind].set(key, g); };
  for (const [w, h] of sizes) {
    const at = `${w}x${h}`;
    await size(w, h); await open('about:blank'); await open(url);
    const landed = async () => { if (await run(`(performance.getEntriesByType('navigation')[0]?.responseStatus ?? 0) >= 400`)) throw new Error(`${await run('location.href')} did not load`); };
    await landed();
    const settle = `(async () => { for (const i of document.images) i.loading = 'eager'; await Promise.race([Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => 0))]), new Promise((r) => setTimeout(r, 8000))]); await new Promise((r) => setTimeout(r, 800)); return 1; })()`;
    await run(settle);
    for (const c of opts['--click']) {
      if (!await run(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(c)})].find((x) => !x.matches(':disabled') && x.offsetWidth !== 0 && x.offsetHeight !== 0 && x.checkVisibility({ opacityProperty: true, visibilityProperty: true })); if (!e) return false; e.scrollIntoView({ block: 'center', behavior: 'instant' }); e.click(); return true; })()`)) throw new Error(`--click ${c}: nothing visible and enabled matches at ${at}`);
      await sleep(1000); await within((async () => { while (busy.size) await sleep(100); })(), `the page after --click ${c}`); await landed(); await run(settle);
    }
    const end = await run('location.href');
    if (end !== new URL(url).href) notes.push(`${at}: the address is now ${end}`);
    await run(`window.__windowCheck = (${inPage})(${w}, ${h}, ${SIDE}); document.head.insertAdjacentHTML('beforeend', '<style>*{pointer-events:auto!important}</style>'); 1`); // elementsFromPoint skips pointer-events: none
    const { list, missing } = await run('__windowCheck.pictures()');
    for (const p of list) if (p.share < SHARE) add('photo', p.key, at, `${Math.floor(p.share)}%`, p);
    for (const m of missing) add('missing', m.slice(0, 120), at, '');
    for (const [text, px] of await run('__windowCheck.sides()')) add('side', text, at, px);
    const wide = await run(`document.documentElement.scrollWidth - ${w}`);
    if (wide > 0) add('scroll', 'the page', at, `${wide}px`);
    const shots = [], total = await run('document.documentElement.scrollHeight');
    if (total > h * MAX_SHOTS) notes.push(`${at}: the sheet stops after ${MAX_SHOTS} of ${Math.ceil(total / h)} windows`);
    for (let step = 0; step * h / 2 < total; step++) {
      await run(`scrollTo({ top: ${step * h / 2}, behavior: 'instant' }); 1`); await sleep(120);
      for (const o of await run('__windowCheck.overlaps()')) add('overlap', o, at, '');
      if (step % 2 === 0 && shots.length < MAX_SHOTS) shots.push((await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 })).data);
    }
    const col = w < 768 ? 300 : 620;
    await sheet(`${base}-${at}`, w < 768 ? 1890 : 1920, shots.map((d) => `<img style="width:${col}px;margin:4px" src="data:image/jpeg;base64,${d}">`).join(''));
  }
  const worst = [...found.photo].map(([k, g], n) => { const p = g.data, s = Math.min(1, 700 / p.dw, 500 / p.dh), px = (v) => `${v * s}px`;
    const part = `<div style="position:relative;overflow:hidden;width:${px(p.vw)};height:${px(p.vh)}"><img src="${esc(p.src)}" style="position:absolute;left:${px(-p.x)};top:${px(-p.y)};width:${px(p.dw)};height:${px(p.dh)}"></div>`;
    return `<p>${n + 1}. ${esc(k)}: ${Math.floor(p.share)}% shown</p><div style="display:flex;gap:16px">${part}<div style="position:relative"><img src="${esc(p.src)}" style="width:${px(p.dw)};height:${px(p.dh)};opacity:.6"><div style="position:absolute;outline:4px solid red;left:${px(p.x)};top:${px(p.y)};width:${px(p.vw)};height:${px(p.vh)}"></div></div></div>`; });
  if (worst.length) await sheet(`${base}-crops`, 1500, worst.join(''));
  const titles = { photo: `Photographs showing under ${SHARE}% of themselves (see ${base}-crops.png)`, overlap: 'Text over text', side: `Text within ${SIDE}px of a side`, scroll: 'Sideways scroll', missing: 'Pictures that did not load (not checked)' };
  const text = [`${pages[0]} at ${sizes.map((s) => s.join('x')).join(', ')}${opts['--click'].map((c) => `, after clicking ${c}`).join('')}`, ...notes];
  for (const [kind, title] of Object.entries(titles)) { text.push('', `${title}: ${found[kind].size}`); [...found[kind]].forEach(([k, g], n) => text.push(`  ${n + 1}. ${k}: ${[...g.at].map(([a, v]) => (v ? `${v} at ${a}` : a)).join(', ')}`)); }
  text.push('', 'Look at every sheet and crop: this lists, it does not judge.');
  fs.writeFileSync(path.join(out, `${base}.txt`), `${text.join('\n')}\n`);
  console.log(text.join('\n'));
  return 0;
});
