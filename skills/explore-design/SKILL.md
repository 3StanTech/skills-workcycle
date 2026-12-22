---
name: explore-design
description: >-
  Explore a UI, brand or image idea and turn it into an approved mock:
  discovery, 2–3 directions, an imagery choice, a page plan, coded sample mocks
  per direction compared side by side, the winner refined in Lavish, then a
  cold-start explore doc for create-plan. Trigger: /explore-design,
  $explore-design, "design exploration", "mock this up", "mock round", "design
  concepts", "website/landing page mocks", "app screen concepts", "brand board",
  "logo system". Not for polishing or critiquing an existing UI (impeccable),
  building from an approved mock (implement), or non-visual ideas (explore).
---

# Explore design

Shape a visual idea with the owner, show it as mocks, refine the chosen one in Lavish, and write an explore doc whose spec is the approved mock.

## Purpose

The same four aims as [explore](../explore/SKILL.md) (the goal, the problem, the finish line, the direction), plus a fifth: **an approved mock** that `/implement` can apply instead of redesigning. Explore-design succeeds when the owner picks a mock in Lavish and create-plan can start from the doc without asking discovery questions again.

**Decision points:** ask with the host's question tool, 2 to 4 options, the recommended one first (never on a model tier); without one, print a numbered list. Wait for the answer; never proceed on an assumption. Explain before re-asking when an answer signals uncertainty: a short side-by-side table (what each option is like in practice, its cost, when it is right), a recommendation with the reason, then ask again. Free text inside an answer is the real answer even against the options: act on it, clarification requests included.

**Tone:** friendly, plain English, one decision at a time. Interactive only: never run the stages autonomously unless the request says "no questions" or "just plan it".

## Boundary

- **No product source.** Mocks, images, specimens and Lavish pages live only in a mocks folder outside every product repo: with a workcycle root, the work folder's `mocks/` ([paths](../handoff/references/paths.md)); otherwise `<project>/<slug>-mocks/` for a non-git project folder, `<project-parent>/<project>-handoffs/<slug>-mocks/` for a git repo, or the mocks rule in `~/.agents/local/workcycle.md` when it has one for this work. The plan-only hook enforces this for headless launches.
- **Image workers** need an explicit model and effort from the owner (`~/AGENTS.md` → Delegation) and launch through the `headless` wrappers with `--cwd` set to the mocks folder. One worker at a time.
- **Never AI-generate** a logo, a real person's likeness, or readable text. Layer text, prices and logos in code.
- **Honest content.** Unconfirmed facts carry a visible "Confirm with <owner>" tag and go in `owner-questions.md`. Never invent scope, testimonials, prices or product facts.
- A named implementer ("implement using …") is recorded verbatim in the doc and starts nothing.
- **Cloud sessions** (`CLAUDE_CODE_REMOTE=true`, including a Claude Project's cloud threads): Lavish cannot run there. Every Lavish step runs in a thread on the owner's machine, or uses the Artifact stand-in when the machine is off, per [Lavish review → Cloud sessions](references/lavish-review.md#cloud-sessions).

---

## 1. Discover

**Goal:** a restatement the owner confirms, grounded in how the thing looks today.

1. Read the request and the project context (instruction files, `master.md`, brand sources, existing tokens).
2. **Render the current state** at phone (390px) and desktop (1366–1440px). Measure what matters: page height in phone screens, where the primary action sits and whether it stays reachable, text sitting on bare backgrounds, horizontal overflow.
3. **Check the brand with evidence,** not by eye: embedded fonts (`pdffonts` on a deck), exact palette values, the real logo file.
4. Ask 2–4 clarifying questions, always including **"Stay faithful to the current brand, evolve it, or explore new feels?"** That answer sets the directions, the type candidates and how far colour may move.
5. Write the restatement in [explore's format](../explore/references/doc-format.md#restatement-format) and ask: Matches / Mostly, with corrections / Off. On confirmation, create the mocks folder (if absent) with a minimal `README.md` (Start here plus the gate log) and write `restatement.md` beside it: the restatement **verbatim**, with the owner's corrections and additions in their words, dated. The README's Read first lists it; the gate-log row, labelled "Stage 1 restatement confirmed", stays a one-line summary. A later drift update rewrites the file and adds a dated gate-log row.

**STOP** at the questions and at the restatement.

## 2. Directions and medium

**Goal:** 2–3 named directions, the imagery source, the medium for each asset, and the cost, agreed before anything is built or generated.

1. Read the [router](references/router.md) and the [motion skill map](../implement/references/ui-build/motion.md#skill-map); brand first, then only the rows this request names.
2. Propose 2–3 directions with a one-line idea each. One is always **"re-align and fix"** (the current brand, corrected). Seed the others from the [direction library](references/directions/README.md) when a feel matches; it is a starting point, never a requirement to enlarge the brief. Give each its **ambition** in one line (signature move, motion, imagery), since a model may keep visuals simple unless asked; carry it into the README, builder specs and the doc.
3. **Expert lens:** answer [be-ambitious](../be-ambitious/SKILL.md) questions 1–3 for the design field at hand (e.g. conversion design, editorial identity) and let them sharpen the directions, not enlarge them.
4. Ask the **imagery question** ([medium and providers → Imagery question](references/medium-and-providers.md#imagery-question)): AI image generation, Claude-made visuals, the owner's or licensed photos, or a mix. Ask the **image-worker model and effort** only when AI is in the answer (two questions, no "(Recommended)" label on a tier). Ask whether the **background** is in scope (a canvas, shader or textured backdrop behind the page; see [backgrounds](references/backgrounds.md)). Ask whether to run a **structure-first round** (recommended when a direction changes the page's layout, not for restyle-only work; see [coded mocks → Structure round](references/coded-mocks.md#structure-round)).
5. Choose the **medium per asset** with [medium and providers](references/medium-and-providers.md): coded HTML for the sample mocks, SVG for marks and icons, the imagery answer for pictures.
6. State the count and cost: one coded sample mock per chosen direction (more of any direction on request; past **6 mocks per round**, re-confirm count and cost first), images if any, likely sessions.
7. Create or complete the mocks folder (layout in [coded mocks](references/coded-mocks.md)): `README.md` and `restatement.md` are already there from Stage 1; add `content.md`, `owner-questions.md`, `generation-prompts.md`, `ASSET-LICENSES.md`.
8. **Motion check:** when a chosen direction is liquid glass or has an Apple feel, run `apple-design` now, before the STOP, and carry what it says into that direction's mock (skill map in [motion](../implement/references/ui-build/motion.md#skill-map)).

**STOP** for the pick of directions, imagery and medium.

## 2b. Page plan

For landing, marketing and other conversion pages in the web mode, run [landing-page](../landing-page/SKILL.md) §1–2 (intake and page plan) inside the round. Its output fills `content.md`, the only copy source for every mock, and its open facts go to `owner-questions.md`. Brand work skips it with a one-line reason. **App screens run the ranking only** (landing-page §2 → Structure, "Rank before arranging"), written to `content.md` as an ordered, grouped list per screen, with each removed item and its reason, and stop for approval of it. When the brief already supplies final copy, reuse it as `content.md` but still settle and approve the plan's other decisions (structure, layout, index or noindex).

**STOP** for approval of the page plan.

## 3. Mock round

Run the steps in order. Each step reads only its router rows. Skip any step the brief already settles and say so. Preview every step inline in chat (a contact sheet is fine for sets). Record each decision in the README gate log the moment it is made, with the date.

| Step | What happens | Reference |
|---|---|---|
| **G2b Structure** (optional) | Only when Stage 2 chose it: each direction as a greyscale, image-free, clickable layout on the real `content.md` (system font, no brand colour, placeholders sized like the real media), compared in the live viewer with a one-line why per direction and beside each key decision. The owner picks a structure or a named mix; G3 then styles only the chosen structure(s). When chosen, it runs **first**, before G1 and G2: type and moods are settled on the picked structure | [coded mocks → Structure round](references/coded-mocks.md#structure-round), [live viewer](references/live-viewer.md) |
| **G1 Type** | A specimen page with complete pairings (or single faces, for a single-typeface direction) along feeling axes, on the real brand colours. Only when type is still open | [coded mocks → Type gate](references/coded-mocks.md) |
| **G2 Moods** (optional) | Only when the imagery answer includes AI and a direction is still wide open: one probe image, then one mood frame per direction as a contact sheet | [medium and providers](references/medium-and-providers.md), [web](references/web.md) |
| **G3 Sample mocks** | One coded mock per chosen direction, all on the same `content.md`, on the production stack's conventions and the floor; more of any direction on request (count and cost stated first). The [window check](references/coded-mocks.md#window-check) and [first visit](references/coded-mocks.md#first-visit) come first. Phone and desktop screenshots in chat as a contact sheet | [coded mocks → Sample round](references/coded-mocks.md), [web](references/web.md), [floor](../implement/references/ui-build/page-craft.md) |
| **Compare** | `compare.html` is a **live viewer**: the real mock fills the window and an Options sheet switches every sample and option in place (keys 1–9 switch samples; each carries a one-line why); the owner queues the pick (a winner or a named mix) from it. Built from the template; it opens only after the window check, the first visit, the sandbox test and the layout pre-flight | [live viewer](references/live-viewer.md), [Lavish review](references/lavish-review.md) |
| **Background** (optional) | Only when Stage 2 put the background in scope: on the winner, pick a type from the menu; when more than one fits, a suggestion board of the types comes first and `prototype` builds only the owner's picks; add effects as options in the winner's docked Options sheet (the live viewer's sheet, inside the mock), tune by measurement (run the recipe's measure, or say why not), record the picks | [backgrounds](references/backgrounds.md), [live viewer](references/live-viewer.md) |
| **G4 Refine** | First the motion pass: `find-animation-opportunities` on the winner, its shortlist added as options in the winner's docked Options sheet. It runs even when the owner approves the mock as is: an approval skips annotation, never the motion pass. Then Lavish opens on the winner, **one page**: the owner annotates elements and uses the docked sheet; notes are listed, applied as marked and shown before and after; the final pick is queued from that sheet; the approved mock is exported. When a refinement has more than one plausible direction, or the owner says something feels off but cannot say what, a [suggestion board](references/coded-mocks.md#suggestion-boards) comes first and only the owner's picks become options in the docked sheet; never guess one fix. At close, run `learn-taste` | [Lavish review](references/lavish-review.md), [live viewer](references/live-viewer.md) |

**Motion skills in the round** ([skill map](../implement/references/ui-build/motion.md#skill-map)) run inside the steps above, never as optional extras; comparing variants of one element (a header, a background, a motion pass) runs `prototype`. If a skill is installed, use it; otherwise apply the house rules in `motion.md` and say so.

**Modes** (from the deliverable the owner asked for):

| Mode | Steps | Reference |
|---|---|---|
| Web and app UI | 2b (conversion pages; ranking only for app screens), G2b (optional, first when chosen), G1–G3, Compare, Background (optional), G4 | [web](references/web.md), [coded mocks](references/coded-mocks.md) |
| Mobile screens | G1; screen concepts as images (G2) only when AI imagery was chosen, otherwise coded screens; G4 only if HTML is built | [mobile](references/mobile.md) |
| Brand and logos | G1, G2 boards (when AI was chosen), marks redrawn as SVG, G4 on an HTML board | [brand](references/brand.md) |
| Image-only | G2, then stop and deliver; no doc unless asked | [medium and providers](references/medium-and-providers.md) |

**Every round closes with `learn-taste`**, also in modes that stop before G4 (image-only, mobile without HTML): it proposes rules from the round, and the owner approves each.

A technical fix never triggers a new image set or a new sample. Regenerate unreadable details without silently expanding the deliverable.

## 4. Scope

Follow Stage 4 of [explore](../explore/SKILL.md) (read that section only): components with effort and dependencies, minimum version first; the roadmap question whenever 2 or more phases each need their own plan, raised unasked; the **parallel check** for each pair of phases; and, for every scope, a recommendation of **where the next steps run**.

**STOP** for review.

## 5. Write the explore doc

1. Write `plans/explore-YYYY-MM-DD-<slug>.md` in explore's [doc format](../explore/references/doc-format.md) (in the work folder, outside product repos), including its Start here block and Decisions made in chat, and create the roadmap there if Stage 4 chose one. Copy "Confirmed restatement" from `restatement.md`. Fill **Design decisions** with the approved mock file, its export, the mocks folder and every gate decision. The approved mock is the spec for `/implement` (`~/.agents/skills/implement/references/mock-to-code.md`).
2. When decisions remain open, build a [decision page](references/decision-page.md) beside the doc and open it in Lavish.
3. **Run the cold-start gate** (`~/.agents/skills/handoff/references/cold-start-gate.md`) on the mocks README and then on the explore doc, including its "When create-plan is next" section.
4. End with the [ready-to-paste prompt and roster guide](../explore/references/doc-format.md#ready-to-paste-prompt). Carry a roster the user already named verbatim; never pre-fill a tier.

## Resumability

The mocks folder must survive a session limit with nothing lost (`~/AGENTS.md` → Resumable outputs). Rewrite the README's Start here at every gate in the gate's shape (`~/.agents/skills/handoff/references/cold-start-gate.md`): the goal and the gate reached, a dated Verified line, Read first, the Next paste command, and "No `/handoff` needed"; then run the gate on the README. A fresh session given only the README path continues the round. Mid-gate stops use `/handoff` or `/handoff now`.

## Guardrails

- Never generate images unless the imagery answer includes AI and the owner approved model, effort and count; probe first.
- Never ask the owner to approve a filename; show the image or screenshot.
- Never run `lavish-axi share` or publish mocks anywhere public; the exceptions are the private Artifact stand-in in a cloud session ([Lavish review → Cloud sessions](references/lavish-review.md#cloud-sessions)) and pushing the mocks folder to the private workcycle root through the cold-start gate's step 8.
- Log every image prompt in `generation-prompts.md` and every asset's source and licence in `ASSET-LICENSES.md`.
