// review-pages.mjs (explore-design live-viewer template; Node 22+, built-ins only).
// One root-level review entry per mock page that lives in a subfolder, so each such page can be
// opened in Lavish on its own. Lavish serves only the opened file's folder (symlinks that leave it
// are refused), and a page at <X>/index.html links ../shared and ../assets, so it cannot be opened
// from its own folder. This writes review-<X>.html at the mocks root: the page's own markup with
// <base href="<X>/"> first in <head>, so every relative URL (markup, stylesheets, scripts, images a
// script sets) resolves as it does in <X>/index.html, from the one source. Lavish's own script loads
// from a root path (/sdk.js), which <base> leaves alone. A small inline script keeps in-page links
// ("#main", "#") on the entry, since <base> would send them to <X>/.
//
//   node tools/review-pages.mjs           write every entry; run after sandbox-prep (which stamps the
//                                         pages' asset links) and after any edit to a page
//   node tools/review-pages.mjs --check   change nothing; exit 1 if an entry is missing, stale, edited
//                                         or orphaned, or the manifest does not match
//
// Which pages: tools/prep.config.json "reviewPages" (globs relative to the mocks folder; * stays
// inside one folder, ** crosses folders, **/ also matches no folder), default ["*/index.html"].
// Only regular files that declare <html data-mock> get an entry; pages at the root need none and
// are skipped. Entry names: <X>/index.html -> review-<X>.html, <X>/<name>.html ->
// review-<X>-<name>.html (folders joined by -); two pages whose names differ only in case stop the run,
// and so does an existing review-* file whose name differs from a wanted entry's only in case (owned or
// not): delete the old one and re-run (a case-only rename is never done in place).
// Entries are generated: never edit one; edit the page and re-run. Ownership is recorded, never read
// from page text (tools/review-entry.mjs): after the entries, the tool writes
// tools/review-pages.manifest.json with each entry's name, page and sha256. It overwrites or removes a
// file only when that file is listed with a matching hash, or is byte-identical to the entry it would
// write. A hand-written, edited or linked file at a name it needs, or an edited listed entry whose page
// is gone, stops the run before anything is written; unlisted review-*.html files it does not need are
// never touched. sandbox-prep skips exactly the listed, unedited entries. The Options sheet docks
// inside each entry (no dock param), with only that mock's options.
// A page declares a mock only on an <html data-mock=…> tag that comes first in the file (after an
// optional BOM, <!doctype> and comments); one that follows other content declares none. Its <head>
// start tag must follow that <html> tag (whitespace and comments between are fine). The head is read
// as markup up to its real </head>: comments, and the text inside its script, style, title, noscript
// and textarea elements (up to their first closer), are skipped, so a <base> or </head> written there
// does not count; a real <base> tag in the head stops the run, as does a missing </head>. A <template>
// start tag in the head (outside those) also stops the run: template content is not parsed, so no
// entry is made for such a page. Pages are read and entries written byte for byte (the inserted text is ASCII; a UTF-8 BOM
// stays first), so an entry is the page's exact bytes plus the insertions, and its recorded hash is
// the hash of those bytes.
// Writing: each entry is staged in a new file of its own (exclusive create, recorded before any byte
// is written) and moved into place; a new name is linked without replacing anything that appeared
// meanwhile; before each overwrite or removal the file is checked again against what the run saw.
// Every staging file this run made is removed whatever happens; one that cannot be removed fails the
// run (exit 1).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ENTRY_NAME as ENTRY, MARK, MANIFEST, readManifest, sha256, entryState, leadingHtmlTag } from './review-entry.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const unknown = args.filter((a) => a !== '--check');
if (unknown.length) { console.error(`unknown argument: ${unknown.join(' ')}\nusage: node tools/review-pages.mjs [--check]`); process.exit(2); }
const CHECK = args.includes('--check');

let cfg = {};
const cfgPath = path.join(ROOT, 'tools', 'prep.config.json');
try { if (fs.existsSync(cfgPath)) cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); }
catch (e) { console.error(`tools/prep.config.json: ${e.message}`); process.exit(2); }
const globs = cfg.reviewPages ?? ['*/index.html'];
if (!Array.isArray(globs) || !globs.every((g) => typeof g === 'string')) { console.error('tools/prep.config.json: "reviewPages" must be a list of globs'); process.exit(2); }
const esc = (t) => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
const toRe = (g) => new RegExp('^' + g.split('**/').map((a) => a.split('**').map((b) => b.split('*').map(esc).join('[^/]*')).join('.*')).join('(?:.*/)?') + '$');
const res = globs.map(toRe);

// Every page below the root, skipping tools/, classic/, node_modules/, dot and _ folders.
const pages = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name.startsWith('_')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!['tools', 'classic', 'node_modules'].includes(e.name)) walk(p); }
    else if (e.isFile() && e.name.endsWith('.html')) pages.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
};
walk(ROOT);

const GUARD = `<script>
/* Review entry only: <base> points relative links at the page's folder, so in-page links
   ("#main", "#") are kept on this page here. */
addEventListener('click', function (e) {
  var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  var id = a.getAttribute('href').slice(1), t = null;
  try { t = id ? document.getElementById(decodeURIComponent(id)) : null; } catch (err) {}
  if (!t) return;
  t.scrollIntoView();
  if (!t.hasAttribute('tabindex') && t.tabIndex < 0) t.setAttribute('tabindex', '-1');
  t.focus({ preventScroll: true });
});
</script>
`;

const errors = [];
const want = new Map(); // entry file name -> Buffer
const pageOf = new Map(); // entry file name -> page
const tagAt = (re, text, from) => { re.lastIndex = from; return re.exec(text); };
// The head's markup from `from` (just after its start tag) to the real </head>: { close, base, template },
// the index of that </head> (-1 when there is none), whether a <base> tag comes before it, and whether a
// <template> start tag does (the scan stops there: its content is never parsed). Comments are skipped,
// and so is the text of the elements whose content is not markup, up to their first closer.
const TEXT_ONLY = new Set(['script', 'style', 'title', 'noscript', 'textarea']);
const TAG = /<(\/?)([a-z][a-z0-9-]*)(?=[\t\n\f\r />])(?:[^>"']|"[^"]*"|'[^']*')*>/iy;
function scanHead(html, from) {
  let base = false;
  for (let i = from; ;) {
    const lt = html.indexOf('<', i);
    if (lt < 0) return { close: -1, base };
    if (html.startsWith('<!--', lt)) {
      const end = html.indexOf('-->', lt + 4);
      if (end < 0) return { close: -1, base };
      i = end + 3;
      continue;
    }
    const m = tagAt(TAG, html, lt);
    if (!m) { i = lt + 1; continue; } // a '<' that starts no tag is text
    const name = m[2].toLowerCase();
    i = lt + m[0].length;
    if (m[1]) { if (name === 'head') return { close: lt, base }; continue; }
    if (name === 'template') return { close: -1, base, template: true };
    if (name === 'base') base = true;
    if (TEXT_ONLY.has(name)) {
      const closer = tagAt(new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, 'ig'), html, i);
      if (!closer) return { close: -1, base };
      i = closer.index; // the closer itself is read next, as an end tag
    }
  }
}
for (const rel of pages.filter((p) => p.includes('/') && res.some((r) => r.test(p))).sort()) {
  const html = fs.readFileSync(path.join(ROOT, rel), 'latin1'); // one char per byte: written back unchanged
  const lead = leadingHtmlTag(html);
  if (!/^[a-z0-9-]+$/i.test(lead.attrs.get('data-mock') || '')) continue;
  const dir = path.posix.dirname(rel), base = path.posix.basename(rel, '.html');
  const name = `review-${[...dir.split('/'), ...(base === 'index' ? [] : [base])].join('-')}.html`;
  if (!ENTRY.test(name)) { errors.push(`${rel}: folder or file name gives an entry name with characters other than a-z, 0-9 and -`); continue; }
  const clash = [...want.keys()].find((k) => k.toLowerCase() === name.toLowerCase());
  if (clash) { errors.push(`${rel}: entry ${name} is already taken by another page (${clash}; names that differ only in case are one file on most disks)`); continue; }
  const headTag = tagAt(/(?:\s|<!--[\s\S]*?-->)*<head(?=[\s>/])(?:[^>"']|"[^"]*"|'[^']*')*>/iy, html, lead.end);
  if (!headTag) { errors.push(`${rel}: expected a <head> start tag right after <html> (whitespace and comments may come between)`); continue; }
  const at = headTag.index + headTag[0].length;
  const head = scanHead(html, at);
  if (head.template) { errors.push(`${rel}: has a <template> in its head; a review entry cannot be made for it (move the template into the body)`); continue; }
  if (head.close === -1) { errors.push(`${rel}: no </head> (one inside a comment, or inside a script, style or other text-only element, does not count)`); continue; }
  if (head.base) { errors.push(`${rel}: already has a <base>; an entry cannot redirect it`); continue; }
  const bodyEnd = html.toLowerCase().lastIndexOf('</body>');
  if (bodyEnd < at) { errors.push(`${rel}: no </body>`); continue; }
  const insert = `\n  <base href="${dir}/">\n  <!-- ${MARK} from ${rel}: do not edit; edit that page and re-run. -->`;
  want.set(name, Buffer.from(html.slice(0, at) + insert + html.slice(at, bodyEnd) + GUARD + html.slice(bodyEnd), 'latin1'));
  pageOf.set(name, rel);
}

// What is on disk now, grouped by lower-case name: names that differ only in case are one file on
// a case-insensitive disk and two on a case-sensitive one, so a group of two stops the run.
let manifest;
try { manifest = readManifest(ROOT); } catch (e) { console.error(e.message); process.exit(1); }
const onDisk = new Map();
for (const d of fs.readdirSync(ROOT, { withFileTypes: true }).filter((x) => ENTRY.test(x.name))) {
  const k = d.name.toLowerCase();
  if (onDisk.has(k)) errors.push(`${onDisk.get(k).name} and ${d.name}: names that differ only in case; keep one (this tool will not choose)`);
  else onDisk.set(k, d);
}
const refuse = {
  'not-regular': (f) => `${f}: is a link or not a regular file; this tool writes only regular files it recorded. Move or delete it`,
  unlisted: (f) => `${f}: exists and was not written by this tool; move or rename it (it would be overwritten by the entry for a page)`,
  'listed-edited': (f) => `${f}: edited or replaced since this tool wrote it, so it is no longer what this tool wrote; delete it and re-run (edit the page, never the entry)`,
};
const sameBytes = (f, buf) => fs.readFileSync(path.join(ROOT, f)).equals(buf);
// Ours to replace or remove: a listed, unedited regular file, or one byte-identical to the entry.
const owned = (f, buf) => { const st = entryState(ROOT, f, manifest); return st === 'listed-ok' || (buf && (st === 'unlisted' || st === 'listed-edited') && sameBytes(f, buf)); };
const stale = [];
for (const [name, content] of want) {
  const d = onDisk.get(name.toLowerCase());
  if (!d) { stale.push(name); continue; }
  if (d.name !== name) { errors.push(`${name} (for ${pageOf.get(name)}) and ${d.name}: names that differ only in case; delete ${d.name} and re-run (this tool does not rename an entry)`); continue; }
  const state = entryState(ROOT, d.name, manifest);
  const same = state !== 'not-regular' && sameBytes(d.name, content);
  if (state !== 'listed-ok' && !same) { errors.push(refuse[state](d.name)); continue; }
  if (!same) stale.push(name);
}
// Entries whose page is gone: only listed, unedited files are removed; unlisted files are left alone.
const wantLower = new Set([...want.keys()].map((k) => k.toLowerCase()));
const orphans = [];
for (const d of onDisk.values()) {
  if (wantLower.has(d.name.toLowerCase()) || !manifest.entries.has(d.name)) continue;
  const state = entryState(ROOT, d.name, manifest);
  if (state === 'listed-ok') orphans.push(d.name);
  else errors.push(`${refuse[state](d.name)} (its page is gone)`);
}
const nextManifest = JSON.stringify({
  note: 'Written by tools/review-pages.mjs: the review entries it owns. Never edit; delete an entry and re-run instead.',
  version: 1,
  entries: [...want].sort(([a], [b]) => a.localeCompare(b)).map(([name, content]) => ({ name, page: pageOf.get(name), sha256: sha256(content) })),
}, null, 2) + '\n';
const manifestPath = path.join(ROOT, MANIFEST);
const manifestNow = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, 'utf8') : null;
const manifestStale = want.size || manifestNow !== null ? manifestNow !== nextManifest : false;

if (errors.length) { console.error(errors.join('\n') + '\nnothing was written'); process.exit(1); }
if (CHECK) {
  if (stale.length || orphans.length || manifestStale) {
    console.error([...stale.map((f) => `${f}: missing or stale`), ...orphans.map((f) => `${f}: its page is gone`),
      ...(manifestStale ? [`${MANIFEST}: does not match the entries`] : [])].join('\n') + '\nrun: node tools/review-pages.mjs');
    process.exit(1);
  }
  console.log(`review entries current: ${want.size ? [...want.keys()].join(', ') : 'none (no page matches "reviewPages")'}`);
  process.exit(0);
}

const staged = []; // removed at the end, whatever happens
const stage = (p, buf) => {
  for (;;) {
    const tmp = `${p}.tmp-${process.pid}-${crypto.randomBytes(4).toString('hex')}`;
    let fd;
    try { fd = fs.openSync(tmp, 'wx'); } catch (e) { if (e.code === 'EEXIST') continue; throw e; }
    staged.push(tmp); // recorded before any byte is written, so a failed write is removed too
    try { fs.writeFileSync(fd, buf); } finally { fs.closeSync(fd); }
    return tmp;
  }
};
const changed = (f) => new Error(`${f} changed while this tool was running; nothing more was written. Re-run it`);
// Links a staged new entry in at p; never replaces a file that appeared there meanwhile.
const place = (tmp, p, name) => { try { fs.linkSync(tmp, p); } catch (e) { throw e.code === 'EEXIST' ? changed(name) : e; } };
try {
  for (const name of stale) {
    const old = onDisk.get(name.toLowerCase());
    const p = path.join(ROOT, name), buf = want.get(name);
    const tmp = stage(p, buf);
    if (!old) { place(tmp, p, name); continue; }
    if (!owned(name, buf)) throw changed(name); // checked again right before the overwrite
    fs.renameSync(tmp, p);
  }
  for (const f of orphans) { if (!owned(f, null)) throw changed(f); fs.unlinkSync(path.join(ROOT, f)); }
  if (manifestStale) fs.renameSync(stage(manifestPath, nextManifest), manifestPath);
} catch (e) {
  console.error(`review-pages: ${e.message}`);
  process.exitCode = 1;
} finally {
  for (const t of staged) {
    try { fs.unlinkSync(t); } catch (e) {
      if (e.code !== 'ENOENT') { console.error(`review-pages: could not remove the staging file ${t}: ${e.message}`); process.exitCode = 1; }
    }
  }
}
if (!process.exitCode) console.log(`wrote ${stale.length ? stale.join(', ') : 'nothing (all current)'}${orphans.length ? `; removed ${orphans.join(', ')}` : ''}${manifestStale ? `; updated ${MANIFEST}` : ''}`);
