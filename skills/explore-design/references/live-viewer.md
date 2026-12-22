# Live viewer

How the owner picks between things they can see: one page where the real mock fills the window and an Options sheet switches every option in place, so the pick is the switch state. Used for Compare, the Background step, the G4 motion shortlist and visual decision pages. It ships as a copyable template, [`live-viewer/`](live-viewer/), with its own sandbox end-to-end test. Opening and polling are in [Lavish review](lavish-review.md); this file holds the pattern, the contract and the sandbox rules.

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
| `tools/review-entry.mjs`, `tools/chrome-run.mjs` | Shared code of the tools above and below |
| `tools/boardshots.mjs` | Screenshots each panel of a suggestion board ([Tools](#tools)) |
| `tools/window-check.mjs` | The [window check](coded-mocks.md#window-check); options in its header |
| `tools/review-pages.manifest.json` | Not in the template: written by `review-pages.mjs` in a mocks folder; the entries it owns |
| `tools/prep.config.json` | `reviewPages` (pages that get a review entry) and the demo's `bundle`; optional `pages` globs narrow what prep converts |
| `mock-a.html`, `mock-b.html` (+ `-about` pages), `shared/demo.css`, `shared/src/`, `shared/mock.bundle.js`, the `bundle` entry in `tools/prep.config.json` | Demo content; replace it |

1. Copy: `cp -R <skill>/references/live-viewer/. <mocks>/`. Never edit the template in place for a project.
2. Edit `shared/viewer-config.js`; replace the demo mocks. Each mock sets `<html data-mock="<value>" data-page="<page value>" data-lavish-live-reload-root>` (Lavish serves an opened page as `index.html`, so the page must say which it is; the last attribute makes Lavish reload on any change in the folder), loads `shared/viewer-config.js`, `shared/options-sheet.js` and `shared/mock-live.js` as classic scripts (in that order), and calls `MockLive.init({ apply: { key: (value) => … } })`. Keys styled from `html[data-*]` need no handler. A Home a framing page waits on also calls `MockLive.homeReady()` after its first layout (the demo Homes do).
3. **A hand-written mock:** classic scripts from the start, data inline, system or embedded fonts. Prep is needed only for ES modules (list them in `tools/prep.config.json` → `bundle`), local JSON or font files.
4. **A mock made from a site build:** copy the build output into the mocks folder, add `shared/` and `tools/`, run `node tools/sandbox-prep.mjs`, fix what it reports, run it again. Never keep a second Lavish-only copy. Converted scripts are rebuilt from their sources on every run (recorded in `tools/prep.manifest.json`; an inline module moves beside its page as `<page>.module-<n>.mjs`): edit the source, never the file in `classic/`. Prep names what it cannot convert faithfully, with the file and line (some import and export forms); such a module can be built by the project's own bundler as a single classic (IIFE) script and loaded with a plain `<script src>`.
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

How each works inside, what it refuses and why: `tools/README.md` in the template (read it when a tool fails, or before changing one).

- **Review entries:** `node tools/review-pages.mjs` (`--check` changes nothing and exits 1 when an entry is missing, stale, edited or orphaned). Lavish serves only the opened file's folder, so a page in a subfolder that links `../shared` cannot be opened on its own; the tool writes a root-level `review-<X>.html` for each page matching `reviewPages` in `tools/prep.config.json` (default `*/index.html`) that declares a mock on its `<html>` tag. Entries are generated: edit the page, never the entry, and re-run after `sandbox-prep.mjs`. In a folder without a current manifest, run it **before** `sandbox-prep.mjs` too. When it stops, the message names the file to delete or fix.
- **Board screenshots:** `node tools/boardshots.mjs <board.html> <out-dir> <prefix> [--width 1440] [--time-limit 60]` saves every `.panel[id]` of a [suggestion board](coded-mocks.md#suggestion-boards) to `<prefix>-<id>.png`; exit 2 on a setup error or the time limit.
- **Window check:** `node tools/window-check.mjs` ([coded mocks](coded-mocks.md#window-check)).

## Verify before handing back

- `node tools/sandbox-prep.mjs --check` and `node tools/sandbox-e2e.mjs` both exit 0 before a viewer or a docked mock is opened in Lavish. The test frames the viewer with Lavish's flags and walks every mock, page, option and link; it stops with exit 2 at `--time-limit` (default 180 s). `--shot <png>` saves the sandboxed page, `--portable <file>` tests an export, `--report <json>` writes the result, and `--url <Lavish session URL>` runs the viewer or dock checks inside Lavish's frame. It does not prove the owner can click through Lavish's own UI: the owner step does.
- Run both again after any edit to the template in the skill.
- After the open, the [pre-flight](lavish-review.md#before-the-owner-sees-it) reads Lavish's own layout findings before the owner is told the page is ready.

## Hand-off

- The pick (the full state plus the note and, in the dock, the verdict) goes into the mocks README gate log with the date.
- `compare.html`, the three shared review scripts, the `review-*.html` entries, boards and `tools/` (with `tools/review-pages.manifest.json`) are review chrome and never ship. `/implement` ports the picked values into the build.
