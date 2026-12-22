# Live viewer

How the owner picks between things they can see: one page where the real mock fills the window and an Options sheet switches every option in place, so the pick is the switch state. Used for Compare, the Background step, the G4 motion shortlist and visual decision pages. It ships as a copyable template, [`live-viewer/`](live-viewer/), with its own sandbox end-to-end test. Opening and polling are in [Lavish review](lavish-review.md); this file holds the pattern, the contract and the sandbox rules.

## Table of contents
- [When](#when)
- [The viewer](#the-viewer)
- [The mock contract](#the-mock-contract)
- [Works inside Lavish](#works-inside-lavish)
- [Start from the template](#start-from-the-template)
- [One mock: the docked sheet](#one-mock-the-docked-sheet)
- [Tools](#tools)
- [Verify before handing back](#verify-before-handing-back)
- [Hand-off](#hand-off)

## When

- Lead with the viewer for any choice the owner can see: greyscale layouts in the [structure round](coded-mocks.md#structure-round), sample mocks at Compare, variants of one element, background effects, the motion shortlist, a visual decision on a [decision page](decision-page.md).
- Count decides the host: **two or more mocks** → `compare.html`, the viewer; **one mock** (Background, G4) → open that mock, and the same sheet docks inside it ([below](#one-mock-the-docked-sheet)). Lavish annotates elements of the page it serves, not of a mock nested in the viewer's frame, so element notes need the mock opened on its own.
- Non-visual choices stay on Lavish's `input` playbook.
- Screenshots and contact sheets are chat previews and README material, never the pick page.

## The viewer

- The real mock fills the window at its design width and scales down to fit; it is never a thumbnail.
- The Options sheet is non-modal: it opens and closes (✕, Esc, the floating pill) and fits a **1080×700** window, the size Lavish checks layout at.
- Every option applies live inside the mock. Only a change of mock or page, or a flag the page reads once (`reload: true`), reloads the frame.
- The recommended choice is starred and pre-selected. An option that does not apply to the current mock is disabled and hidden in the viewer (it shows one mock at a time, and the sheet must fit 1080×700 with seven options); in a docked mock it stays visible, dimmed and compact.
- Preview states (menu open, still frame, Desktop/Phone width) sit apart from the pick, labelled "not the pick".
- Keys 1–9 switch mocks (never while typing). A mock or a choice may carry a one-line `why`, shown while it is selected: the owner compares reasons, not only looks.
- One form, one queued prompt with the full state and an optional note, a "Copy answers" fallback, an "Open full size" link. Every sheet ends in its queue button.
- No screenshots on the page.

## The mock contract

- **Initial state** from URL params (`?accent=warm&menu=closed&dock=0`); **live state** from `postMessage({ type: 'mock-set', values })` sent by the viewer.
- `shared/mock-live.js` mirrors every applied key on `<html data-KEY="value">` before calling the mock's handler, so CSS can style from it and the test can read it.
- Accept a message only when `e.source === window.parent` and its type is `mock-set`; never check the origin (it is opaque).
- `dock=0` (always sent by the viewer) marks `<html data-dock="0">`: in-mock review controls carry `data-review-dock` and hide under it.
- Same-folder page links carry the current state; links that leave the folder open a new tab with `noopener noreferrer` added to the link's own `rel`.
- `MockLive.set(key, value)` is how a mock's own control changes a value (a menu button, a light switch); `MockLive.onChange(fn)` hears every change, and the docked sheet uses it to stay in step (two-way).
- `MockLive.init()` may be called late (a deferred script after the page has started): its handlers are taken and given the value already applied. A config with no options list leaves the page running with none.
- **Framing-page protocol** (the template viewer uses only `mock-nav`; a custom framing page, such as a cover that frames several Homes, may use the rest; details in `shared/mock-live.js`): framed with `dock=0`, a page posts `{type:'mock-nav'}` once started. With `?reviewNav=<token>` it posts `{type:'mock-ready', mock, page, nav}` instead, only after it called `MockLive.homeReady()` (after its own initialization and first layout), every configured value the URL names applied and no startup error happened (`MockLive.handshake()` reports the state); `mock-set` messages must then carry the same `nav`, and a link followed inside the frame drops the token (the new page posts `mock-nav`). `MockLive.set()` inside a page framed with `dock=0` posts `{type:'mock-changed', values, at}` (a docked page posts nothing), and a framing page that sends `at` with its `mock-set` never overwrites a newer pick, its own or the page's.
- Under reduced motion a motion option is inert.

## Works inside Lavish

Lavish frames every page without `allow-same-origin`, so the page and every frame nested in it run at an opaque origin, even though `location.origin` still reads as the server's. Lavish serves the opened file's folder and what is under it, nothing above it, and never a root-relative (`/…`) path.

| Symptom | Cause | Rule |
|---|---|---|
| Scripts silently do nothing | Module scripts are fetched in CORS mode and refused | Classic scripts; a mock that keeps ES modules goes through `tools/sandbox-prep.mjs` |
| Data or a list renders empty | `fetch()` of a local file fails | Embed the data (prep's `bundle.data`, or an inline `window.__MOCK_DATA`) |
| Web fonts missing, fallback type | Font files are fetched in CORS mode and fail | Embed local fonts as data URIs with `sandbox-prep.mjs`; never a remote font link |
| Toggles do nothing, reloads work | `postMessage` to `location.origin` is dropped | Post to `'*'`; the mock checks `e.source` and the message type |
| A linked page opens without its menu, options or state | The page was outside the served folder, or the link dropped the state | Every linked page lives in the mocks folder; `mock-live.js` carries the state; outside links open a new tab |
| The page throws on load | Storage access throws | Every `localStorage`/`sessionStorage` call in try/catch |
| A canvas effect throws on local images | `getImageData` on a tainted canvas | Catch it and fall back |
| A browser-pane screenshot comes out black | The pane cannot capture a sandboxed frame | Use the test's `--shot` |

The flags were read from `lavish-axi@0.1.97` (`dist/cli.mjs`, the iframe with `id="artifact"`). After a pin bump, re-read them there and update `tools/sandbox-test.html` to match.

## Start from the template

| File | What it is |
|---|---|
| `compare.html` | The viewer: stage, frame, width fit |
| `shared/viewer-config.js` | `window.VIEWER_CONFIG`: mocks, pages, options, states. **Adapting means editing this file** |
| `shared/options-sheet.js` | The Options sheet, one script for both hosts (viewer and dock); docks itself inside a mock opened on its own |
| `shared/mock-live.js` | The mock side of the contract (`window.MockLive`) |
| `tools/sandbox-prep.mjs` | Makes the folder sandbox-safe in place; `--check` changes nothing; `--portable` finishes an export |
| `tools/sandbox-e2e.mjs` | The end-to-end test, framed with Lavish's flags |
| `tools/sandbox-test.html` | The harness that frames a page with those flags |
| `tools/lavish-warnings.mjs` | Prints Lavish's own open layout findings for the pre-flight |
| `tools/review-pages.mjs` | Root-level review entries for pages in subfolders ([Tools](#tools)) |
| `tools/review-entry.mjs` | Who owns a review entry (the manifest rule) and where a page declares its mock, shared by `review-pages.mjs` and `sandbox-prep.mjs` |
| `tools/chrome-run.mjs` | The Chrome lifecycle shared by the Chrome tools: finding, starting, the time limit, cleanup and the exit code |
| `tools/boardshots.mjs` | Screenshots each panel of a suggestion board ([Tools](#tools)) |
| `tools/window-check.mjs` | The [window check](coded-mocks.md#window-check); options in its header |
| `tools/review-pages.manifest.json` | Not in the template: written by `review-pages.mjs` in a mocks folder; the entries it owns |
| `tools/prep.config.json` | `reviewPages` (pages that get a review entry) and the demo's `bundle`; optional `pages` globs narrow what prep converts |
| `mock-a.html`, `mock-b.html` (+ `-about` pages), `shared/demo.css`, `shared/src/`, `shared/mock.bundle.js`, the `bundle` entry in `tools/prep.config.json` | Demo content; replace it |

1. Copy: `cp -R <skill>/references/live-viewer/. <mocks>/`. Never edit the template in place for a project.
2. Edit `shared/viewer-config.js`; replace the demo mocks. Each mock sets `<html data-mock="<value>" data-page="<page value>" data-lavish-live-reload-root>` (Lavish serves an opened page as `index.html`, so the page must say which it is; the last attribute makes Lavish reload on any change in the folder), loads `shared/viewer-config.js`, `shared/options-sheet.js` and `shared/mock-live.js` as classic scripts (in that order), and calls `MockLive.init({ apply: { key: (value) => … } })`. Keys styled from `html[data-*]` need no handler. A Home a framing page waits on also calls `MockLive.homeReady()` after its first layout (the demo Homes do).
3. **A hand-written mock:** classic scripts from the start, data inline, system or embedded fonts. Prep is needed only for ES modules (list them in `tools/prep.config.json` → `bundle`), local JSON or font files.
4. **A mock made from a site build:** copy the build output into the mocks folder, add `shared/` and `tools/`, run `node tools/sandbox-prep.mjs`, fix what it reports, run it again. Never keep a second Lavish-only copy. Converted scripts are rebuilt from their sources on every run (recorded in `tools/prep.manifest.json`; an inline module moves beside its page as `<page>.module-<n>.mjs`): edit the source, never the file in `classic/`. Prep refuses what it cannot convert faithfully, with the file and line: default and namespace imports, re-exports, dynamic `import()`, `import.meta`, `await` outside an async function, destructuring exports, `export let`/`var`, and exported values the module reassigns (in a classic script importers read a value once, at load). A module it refuses can be built by the project's own bundler as a single classic (IIFE) script and loaded with a plain `<script src>`.
5. Run `node tools/sandbox-prep.mjs` after editing any shared script (it re-stamps the `?v=` cache-bust on every page).
6. **Presets** (`presets` in the config) are buttons that set several options at once: `values` is a map, `'rec'` (every recommended choice) or `'start'` (every start value). A mock opened with `?preset=<id>` (or the older `?bg=<id>` / `?bg=key:value,…`) starts from it.

## One mock: the docked sheet

- Opened on its own (no `dock` param, as Lavish serves it), a mock gets the same sheet docked inside it (`shared/options-sheet.js` mounts it once the page has started): the options that apply to this mock, the preview states, a note, a verdict (Approve / Changes needed) and **Queue final pick**.
- It hides the mock, page and width rows; an option for other mocks only is disabled, dimmed and compact.
- The pill sits bottom-left (`dockCorner` moves it) and the sheet starts **closed**, so it never covers what the owner annotates. A page with its own bottom band lifts the pill above it with `--osh-lift` on `:root`.
- The pill toggles the sheet; ✕, Esc, or a click or focus outside it closes it (an outside close leaves focus where the owner put it).
- A value the mock changes itself (its own menu button calling `MockLive.set`) shows in the sheet at once.
- "Open in viewer" opens `compare.html` with the current state, for the phone width.
- A page link inside the docked mock opens the linked page without Lavish's annotation and queue tools (Lavish adds them only to the page it opened): review each page as its own session, and move between pages in the viewer, which follows links followed in its frame.
- The owner annotates elements of the page, flips options and queues the final pick from one page.

## Tools

- **Review entries** (`node tools/review-pages.mjs`; `--check` changes nothing and exits 1 when an entry is missing, stale, edited or orphaned, or the manifest does not match): Lavish serves only the opened file's folder, so a page in a subfolder that links `../shared` cannot be opened on its own. The tool writes `review-<X>.html` at the root for each page matching `reviewPages` in `tools/prep.config.json` (default `*/index.html`; `<X>/<name>.html` gives `review-<X>-<name>.html`) that declares a mock. Each entry is the page's own bytes (a UTF-8 BOM stays first) with `<base href="<X>/">` inserted after its `<head>` start tag (which must follow the `<html>` tag) and an in-page-link guard; the sheet docks inside it. The head is read as markup up to its real `</head>`: comments, and the text of its `script`, `style`, `title`, `noscript` and `textarea` elements (up to their first closer), are skipped, so a `<base>` or `</head>` written there does not count; a real `<base>` tag in the head, or no real `</head>`, stops the run. A `<template>` start tag in the head (outside those) stops the run too, naming the page: template content is not parsed, so move the template into the body (a `<template>` there is fine). Entries are generated (edit the page, re-run after sandbox-prep) and never ship.
  - **Ownership is recorded, never read from page text** (`tools/review-entry.mjs`). After the entries the tool writes `tools/review-pages.manifest.json` (each entry's name, page and sha256). It overwrites or removes a file only when that file is a regular file listed under its exact name with a matching hash, or is byte-identical to the entry it would write (so a deleted manifest is rebuilt on the next run), and checks that again just before each change. A new entry is linked in without replacing a file that appeared meanwhile. Every staging file is removed whatever happens; one that cannot be removed fails the run (exit 1). A hand-written, edited or linked file at a name it needs, an edited listed entry whose page is gone, two `review-*` names that differ only in case, or an existing `review-*` file whose name differs from a wanted entry's only in case (owned or not, for example after a folder `B` was renamed `b`) stop the run before anything is written; the message names both files: delete the old one and re-run (the tool never renames an entry). Unlisted `review-*.html` files it does not need are never touched. The header comment in an entry is for people; no tool reads it.
  - sandbox-prep skips exactly the listed, unedited entries; an edited or replaced listed entry, or a link or folder at an entry name, is a prep error (delete it and re-run `review-pages.mjs`); any other `review-*.html` is checked as a page.
  - **Entries without a current manifest** (a folder from before the manifest, or a run cut off before it wrote the manifest): run `node tools/review-pages.mjs` first. It adopts each entry that is byte-identical to what it would write and records it; anything else it names and leaves alone. Then run `sandbox-prep.mjs` and `review-pages.mjs` as usual. Run prep first instead and it checks those entries as ordinary pages (without their `<base>`) or refuses ones whose recorded hash no longer matches.
  - **Where a page declares its mock:** only on an `<html data-mock=…>` tag that comes first in the file, after an optional BOM (U+FEFF, or its UTF-8 bytes), `<!doctype>` and comments (any quote form; an unquoted value runs to the next space or `>`). A page whose `<html>` tag follows other content declares none and gets no entry.
  - Globs: `*` stays in one folder, `**` crosses folders, `**/` also matches none. The dock's "Open in viewer" link inside an entry still reaches the root `compare.html`.
- **Board screenshots** (`node tools/boardshots.mjs <board.html> <out-dir> <prefix> [--width 1440] [--time-limit 60]`): captures every `.panel[id]` of a static [suggestion board](coded-mocks.md#suggestion-boards) whole, to `<prefix>-<id>.png`, over Chrome's debugging protocol (no npm dependency). It exits 2 on no panel, a setup error, its time limit (whole seconds, 1 to 86400, default 60), or a cleanup that could not end Chrome or remove its temporary profile.
- **Chrome lifecycle** (`tools/chrome-run.mjs`, used by every Chrome tool): Chrome runs in its own process group, and the whole group is ended (SIGTERM, then SIGKILL) before the temporary profile is removed, because its helpers can outlive the main process and write into the profile. A group that does not end keeps its profile and fails the run (exit 2) with the pid and path; so does any other cleanup step that fails. A run that hits its time limit always exits 2, even when its work had finished, and its timeout is handled in one place (the tool's partial report, then the timeout line, once), whichever notices first: the timer, or the monotonic clock checked after cleanup (slow synchronous work that kept the timer from firing). The exit code is then settled, and each exit hook runs once with it (`--report` is written there, once): a hook's return value is ignored, and a hook that throws makes the exit 2. The hook pass itself is outside the time limit. Cleanup waits asynchronously, so a hung cleanup is cut off 15 s after the limit; one synchronous step that never returns cannot be cut off from inside the process.

## Verify before handing back

- `node tools/sandbox-prep.mjs --check` and `node tools/sandbox-e2e.mjs` both exit 0 before a viewer or a docked mock is opened in Lavish. The e2e test has a whole-run limit (`--time-limit <s>`, whole seconds from 1 to 86400, default 180: three times the slowest of three measured runs of the template with seven options, at least 180); it then prints the partial count and exits 2. Each flag takes one value and is given once; anything else, and `--portable` with `--url`, is a usage error (exit 2). `--report <json>` (also with `--portable`) is written once, last, with the exit the tool returns.
- The test serves the folder on a free port, frames `compare.html` with Lavish's flags, and checks: both frames at an opaque origin; the sheet inside 1080×700; every option and choice applied in place (no reload); disabled options; preview states; mock and page switches carrying the values; Phone and Desktop widths; Esc and the pill; the copy fallback; fonts loaded; links followed inside the frame; number keys and Esc (the test focuses the top page's frame that hosts the viewer, found through the frame tree, also under `--url` where the host page may hold other frames; when the viewer sits in a frame inside a frame, every frame element on the way is focused, outermost first, and each must then be its document's active element; it reports the top frame's `src` and fails the check by name when no hosting frame is found or focus did not stay, and then sends none of that check's keys, since they could act in another frame); why-notes; presets; options for other mocks hidden in the viewer, and shown in the dock with every chip at most 24 px tall and shorter than the shortest enabled chip (compared on the measured heights, unrounded) (hidden controls inside a disabled row are not counted by the fit check); the docked sheet on the first mock, including a read-once state that reloads and keeps the page's own parameters, a value set by the mock itself showing in the sheet, and a click outside closing it; the framing-page protocol (`mock-ready` under `reviewNav` whenever the page called `homeReady()`, otherwise a note; `mock-changed` with its time; an older framing pick never overwriting a newer one); no sideways scroll; and no failed request (missing files included) or script error in the folder. It visits every mock and page and follows the links on each. `--url <Lavish session URL>` runs the viewer checks (or the dock checks, whichever the page holds) inside Lavish's frame at DOM level, but not the harness-only runs that follow them (the dock pass on the first mock and the framing-protocol pass); it does not prove the owner can click through Lavish's own UI: the owner step does; `--shot <png>` saves the sandboxed page.
- Run both again after any edit to the template in the skill.
- After the open, the [pre-flight](lavish-review.md#before-the-owner-sees-it) reads Lavish's own layout findings before the owner is told the page is ready.

## Hand-off

- The pick (the full state plus the note and, in the dock, the verdict) goes into the mocks README gate log with the date.
- `compare.html`, the three shared review scripts, the `review-*.html` entries, boards and `tools/` (with `tools/review-pages.manifest.json`) are review chrome and never ship. `/implement` ports the picked values into the build.
