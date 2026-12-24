# Coded mocks

Use for page or section mocks built as HTML/CSS (plus SVG and, where needed, image-model
photography). Aesthetic direction lives in [web](web.md). Scope, routing and approval
live in [medium and providers](medium-and-providers.md).

## Folder

One mocks folder per round, outside every product repo (location: explore-design → Boundary):

```
<mocks>/
  README.md              gate log: each decision, date, and who made it
  restatement.md         the confirmed restatement, verbatim and dated (Stage 1)
  content.md             the only copy source for every mock
  owner-questions.md     unconfirmed facts to ask the client
  generation-prompts.md  exact prompt per generated image (when images are used)
  ASSET-LICENSES.md      per asset: source/model, effort, license boundary
  deck-ref/              renders of the brand source (e.g. pdftoppm pages)
  assets/{brand,img,masters}/
  shared/                tokens.css, components.css, sprites/SVG shared by all directions;
                         viewer-config.js, options-sheet.js, mock-live.js (from live-viewer/)
  type-test.html         specimen page for the type gate
  mock-a.html mock-b.html mock-c.html   one sample per direction
  mock-b2.html …         extra samples of a direction, on request
  compare.html           the live viewer (from live-viewer/)
  tools/                 every file in live-viewer/tools/ (copy the folder whole; inventory:
                         [live viewer](live-viewer.md#start-from-the-template))
  specs/                 optional: shared rules and one spec per direction (Build process)
  board-<topic>.html     optional: a static suggestion board (Suggestion boards)
  background/            optional: copied background recipe files
  approved/              the exported winner
```

Add a preview server entry (e.g. `.claude/launch.json`, port not in use) for the folder.

## Build rules

- **Build on the floor.** Every mock follows [ui-build](../../implement/references/ui-build.md)
  Pillars 1–4 and [page craft](../../implement/references/ui-build/page-craft.md). A
  direction changes the look, never the floor.
- **Same content, different language.** All directions use `content.md` word for word,
  so the user compares visual language, not copy. Directions may differ in headline
  only when the explore doc says so.
- **Shared base first.** Tokens, the brand's signature components (e.g. nameplate cards,
  sticky chat bar, tier tabs), and SVG line art go in `shared/` once; directions
  restyle them through tokens rather than forking markup. Keyframe names are unique
  across shared stylesheets; a clash silently replaces one animation with another and
  shows only with motion on.
- **Real brand material.** Real logo file, exact palette values, real prices and names.
  Never AI-generate a logo, a real person's likeness, or readable text.
- **Honest placeholders.** Unconfirmed facts carry a visible "Confirm with <owner>" tag;
  placeholder reviews are labelled as placeholders. Never invent testimonials.
- **Production-ready structure.** Semantic HTML, the project's CSS approach, no build
  step unless the project has one (`tools/sandbox-prep.mjs` is the exception when a mock
  keeps ES modules, local JSON or font files), relative asset paths (Lavish serves the folder).
- **Sandbox-safe, one copy.** Classic scripts only (no `type="module"`), no runtime
  `fetch()` of local files (embed data), fonts embedded or system, every linked page
  inside the mocks folder, every storage call in try/catch. Each mock loads the three
  shared review scripts and takes its options from URL params and `mock-set` messages.
  A mock made from a site build is converted in place with `tools/sandbox-prep.mjs`,
  never copied a second time for Lavish. See [live viewer](live-viewer.md).
- **Layout that passes Lavish first time** ([known fixes](lavish-review.md#before-the-owner-sees-it)):
  a skip link is hidden in place (clipped to 1px, shown on focus), never off-screen;
  folded content is `display: none`, never clipped by height or `visibility`.
- **Page colour on `<html>`**, not `<body>`, when a fixed canvas sits at a negative
  `z-index`; a body background covers it.
- **Respect project hard rules** (e.g. text on panels, demo banner, noindex) in mocks
  too; a redesign may reinterpret how a rule looks, not drop it.

## Structure round

Optional, only when Stage 2 chose it (G2b). It compares layout and order before colour, imagery or type can sway the pick.

- **One greyscale layout per direction** (`structure-a/b/c.html`), built from `content.md` word for word: system font, greys only, no brand colour, no imagery or custom type; placeholders sized like the real media.
- **Clickable:** buttons, switches, tabs and menus work, so the owner can walk the flow, not just look at it.
- **Compare in the [live viewer](live-viewer.md):** each layout carries a one-line why, and each key decision (navigation, order, density) a why beside it. The same sandbox test and layout pre-flight as any viewer pass before it opens.
- **The pick** (a structure or a named mix) goes into the README gate log with the date; keep the picked file as `structure-<x>.html`. G3 styles only the chosen structure(s).

## Sample round

- **One coded sample per chosen direction** (`mock-a/b/c.html`), all built from `content.md`
  word for word, on the shared base and the floor.
- **More on request:** extra samples of a direction are numbered (`mock-b2.html`,
  `mock-b3.html`) and differ in layout or treatment, not copy.
- **Count and cost first:** state the number of pages before building. Past **6 mocks per
  round**, re-confirm the count and cost with the owner.
- **Compare:** `compare.html` is the [live viewer](live-viewer.md): every sample, page and
  option switchable in place at desktop and phone width, each sample with a one-line why.
  The sandbox test and the layout pre-flight pass before it opens. The owner queues a
  winner or a named mix; only the winner goes to G4. A contact sheet in chat is a
  preview, not the pick.

## Build process (3+ directions)

Offered when a round has three or more directions, or whenever a builder or engine worker builds a mock. Design once, build by spec:

1. **The design lead (the session model) designs once:** a shared kit (tokens, base styles, an image catalogue with focal points, the cleaned logo) and one spec per direction with exact values, a section wireframe, the one signature move, mobile behaviour, don'ts and acceptance checks.
2. **A builder builds a pilot direction** from its spec and self-checks with the [window check](#window-check).
3. **The lead reviews the pilot** on one contact sheet and fixes systemic gaps in the shared rules before fan-out. The builder then builds the rest, one folder each, and the lead reviews again.
4. **Why it works:** a builder holds a direction when it gets exact values, a wireframe and a list of what not to do; prose alone drifts toward generic layouts, and a pilot catches spec gaps once instead of once per direction.

The builder's model and effort are asked of the owner, never defaulted. Each builder gets the design-brief packet (`stance/templates/design-brief-packet.md` in the Orchestration bundle; without it, the same fields written into the brief) and works under [Design authority](#design-authority).

## Design authority

Every design decision and direction comes from the session model (the design lead). Builder and engine-worker briefs leave no design value open: sizes, colours, timings, layout and copy are all given. **If a value does not work or two requirements conflict, STOP and report the options; do not choose.** The worker's report lists those items under "Decisions for the design lead" and anything it measured or saw under "Open readings". The lead reviews every flagged item and adopts or changes it before the owner sees the work, and records each adopted call in the gate log. A project spec that says "choose the quieter option" (or any other self-decide rule) is overridden by this rule.

## Suggestion boards

For any refinement with more than one plausible direction, build one static HTML board in the mocks folder before building live options:

- The board uses the project's tokens and real photographs, one `.panel` per direction with an `id`, and a visible tag on each panel naming the direction and the axis it varies. Motion is shown as key frames side by side.
- Screenshot each panel with `node tools/boardshots.mjs <board.html> <out-dir> <prefix>` ([live viewer](live-viewer.md#tools)), send one sheet in chat, and build only the owner's picks as live options in the docked sheet.
- Never put invented data on a board (numbers, places, counts, names); use the real content or a visible placeholder.

## Type gate

Build `type-test.html` with each candidate on the real brand colours, set in a hero
headline, a price, and the signature component. Offer candidates along feeling axes
(premium/sophisticated · comfort/warmth · modern) as complete pairings (display + text +
accent), plus closest matches to the brand source only if the user wants fidelity.
A single-typeface direction (e.g. clean-geist) is offered single faces instead of
pairings. Directions may use different pairings; the user maps them at the gate.

## Window check

Every mock page, before the owner sees it and after a change to layout or a photograph:

`node tools/window-check.mjs <mock>.html --out <work folder>/runs/window-check`

- Windows: 390×844, 1028×700 (the Lavish panel), 1440×900, 1778×1000 and 1920×1080.
- Use a fresh `--out` folder per run. A state behind a click needs its own run
  (`--click <selector>`).
- **It lists, it never judges,** so a listed item alone never blocks showing the mock. Look at
  every sheet and crop: a cut face, head or subject is a fault; a full-window landscape on a
  phone usually is not.
- Fix or accept each item and log it in the README gate log: `Window check <page>:
  <listed>, <fixed>, <accepted and why>`.

## First visit

Use the mock once as a first-time visitor, on phone and desktop: finish the primary
action, open every menu, state and link. Fix what feels cheap (a default control, a dead
hover, an abrupt cut, an empty state), then re-check what changed. One
pass. A change to direction, copy or structure goes to the owner as an option.

## Review

1. Run the [window check](#window-check), then the [first visit](#first-visit). Check
   page height (in phone screens) and that the primary action stays reachable. Run the
   [page craft](../../implement/references/ui-build/page-craft.md) checks, launch
   checklist included.
2. Show screenshots in chat (phone + desktop per sample). Full-page shots of a page with
   a fixed background are stitched viewport by viewport (a single tall capture shows the
   fixed layer only at the top); check the captured page height and re-shoot a short
   capture; fine detail (stars, hairlines, grain) is shown live or at 1:1, never judged
   from a small crop.
3. Compare the samples in the viewer (`compare.html`, above) and record the owner's pick;
   a one-mock review is the mock with the docked sheet. The sandbox test and the
   pre-flight run first. When Stage 2 put
   the background in scope, run the Background step on the winner next
   ([backgrounds](backgrounds.md)).
4. Open Lavish per [Lavish review](lavish-review.md) on the winner for element-level
   annotation, with the docked sheet for its options and the final pick. The `input`
   playbook is for non-visual choices; visual ones go through the viewer.
5. Handle the owner's notes per [Apply feedback](lavish-review.md#apply-feedback).
6. Record the pick in README. The approved mock is the spec for `/implement`
   ([mock to code](../../implement/references/mock-to-code.md)).
