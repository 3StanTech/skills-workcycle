# Design-source router

Which design sources and skills to read for which request, so a session reads only what the request needs. Read this file at the start of any design session: explore-design, landing-page, a UI build ([ui-build](../../implement/references/ui-build.md)), or a critique of an existing UI.

**Rule:** load the project's brand first (tokens, brand guide, `DESIGN.md`), then read only the rows the request names; never preload the rest. Paths in the table are relative to `~/.agents/skills/`. Inspiration sites are looked at, never distilled ([sources](sources.md) holds the register and its rules).

## Session-start check

1. Read this file and the [motion skill map](../../implement/references/ui-build/motion.md#skill-map). Nothing else yet.
2. Confirm that the skills the matching rows name are installed. Note any that cannot be invoked in this session and must be read by path: Emil Kowalski's `prototype`, `review-animations` and `learn-taste` block model invocation, so read their `SKILL.md` by path. A skill that is not installed falls back to the house rules (skill map → Fallback); say so.
3. Read the brand, then the rows. When a later request in the session names a new area, read that row then.

## Routes

| Request | Read or run, in order | Look at for references (never distilled) |
|---|---|---|
| Colour, palette, theme, light or dark | `explore-design/references/directions/taste/direction.md` §1 (the dials); `explore-design/references/directions/taste/implementation.md` §4.2 Color Calibration; `impeccable` (colorize); `anthropic-skills:theme-factory` for a quick theme set | palletism.art packs (palette and fonts per look); vibrant.design moodboards; styles.refero.design |
| Type | `explore-design/references/coded-mocks.md` → Type gate (G1); `explore-design/references/directions/taste/implementation.md` §4.1 Typography; `apple-design` for optical sizing and tracking; `explore-design/references/directions/minimalist-editorial.md` | recent.design; hairline.lucasmarkes.com |
| Page structure, hero, sections | `landing-page/SKILL.md` §2 → "Rank before arranging"; `explore-design/references/coded-mocks.md` → Structure round (G2b); `explore-design/references/directions/taste/direction.md` §10 vocabulary (Hero Paradigms, Galleries & Media) | supahero.io (hero library); vibrant.design (by section: hero, CTA, footer, bento); cta.gallery; footer.design |
| Direction seed, overall feel | `explore-design/references/directions/README.md`, then one direction file (taste, minimalist-editorial, clean-geist, liquid-glass, industrial-brutalist); the plugin skills `minimalist-ui` and `industrial-brutalist-ui` cover the same ground when installed | designeer.xyz (portfolios, interface craft); kenjilambert.com |
| Glass, Apple feel | `explore-design/references/directions/liquid-glass.md`; `apple-design` | |
| Motion | the [motion skill map](../../implement/references/ui-build/motion.md#skill-map) owns motion routing (which skill at which moment); `explore-design/references/directions/taste/motion-skeletons.md` on demand | amicro.dev; scrolltide.co |
| Backgrounds, shaders, texture | `explore-design/references/backgrounds.md` (type menu, the galaxy recipe, the pro-threads WebGL wallpaper fetched per project) | scrollshaders.com |
| Usability, navigation, overlays, feedback | `implement/references/ui-build/usability.md` | |
| Critique or polish of an existing UI | `impeccable` (kept unedited); the polish guardrails in `implement/references/ui-build.md` | |
| Stuck pick, "something feels off" | `explore-design/references/lavish-review.md` → Apply feedback (Stuck pick); `prototype` | |
| More than one plausible direction for a refinement | `explore-design/references/coded-mocks.md` → [Suggestion boards](coded-mocks.md#suggestion-boards): a static board first, live options only for the owner's picks | |
| A round of 3+ directions, or any builder or engine worker | `explore-design/references/coded-mocks.md` → [Build process](coded-mocks.md#build-process-3-directions) and [Design authority](coded-mocks.md#design-authority); every builder gets the design-brief packet (`stance/templates/design-brief-packet.md`, when the Orchestration bundle is installed; without it, the same fields written into the brief) | |
| Imagery | `explore-design/references/medium-and-providers.md`; `imagegen-frontend-web` or `imagegen-frontend-mobile` (AI direction); `anthropic-skills:canvas-design`, `anthropic-skills:algorithmic-art` (Claude-made visuals) | palletism.art (images with their exact prompts, palette and guide) |
| Image quality, full-bleed and zoom | before designing a full-bleed or zoomed image, check the source's natural size against viewport × device pixel ratio (a 1440 px source shown at 1440 wide on a DPR 2 screen upscales 2×); `explore-design/references/medium-and-providers.md`; ask the owner for the full-resolution original early | |
| Dashboards, data | `dataviz` where the host provides it; otherwise `implement/references/ui-build.md` and the files in `implement/references/ui-build/` | BoardUI (candidate dashboard kit, licence unread; [sources](sources.md)) |
| Section transitions, scroll choreography | assess each section boundary first and list only the weak ones; for one section replacing another in place, the Pinned Hand-off (`explore-design/references/directions/taste/direction.md` §10 → Scroll Animations); `choreograph` (invoke); the motion skill map; `explore-design/references/directions/taste/direction.md` §10 Scroll Animations (Sticky Scroll Stack, Zoom Parallax) and Hero Paradigms (Curtain-Reveal Hero) | |
| Copy, titles, microcopy | the project's `content.md` and brand voice first; `landing-page/SKILL.md` copy guidance; offer 3–4 options with one recommendation; never invent facts (numbers, places, counts) | |
| Measuring motion or performance | `implement/references/verification.md` → [Measure in the browser](../../implement/references/verification.md#measure-in-the-browser) | |
| Learning the owner's taste | `learn-taste` (read by path) → the project's `DESIGN.md`; it closes every explore-design round | |

## Project references

Project-specific references (sites studied for one client, that client's own patterns) stay in that project's mocks `README.md`, never in this file.
