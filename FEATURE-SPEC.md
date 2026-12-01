---
status: approved
issue: 71
branch: feature/71-chameleon-concierge
owners:
  - Brad Frost
  - Ian Frost
last_updated: 2026-12-01
amendments:
  - "2026-12-01: the visualization banner moved from non-goal to goal. It was found: the course site's hero runs it (ed-r-visualzzz, anim=aiDesignSystems). Brad named it as part of the experience on 2026-12-01."
---

# FEATURE-SPEC.md — The Jev + Claude resources experience on main (#71)

> **Phase 2 spec for one unit of work. Status must be `approved` before Phase 3 begins (AGENTS.md §4.2).**
>
> **This file is deleted when the branch merges.**

## 0. Origin

`design/13-chameleon-resources` (#13) explored a question-driven resources homepage and was used to record the Chapter 5 generative UI lesson. It was archived as `archive/design-13-chameleon-resources` in October and a replacement, `feature/26-a2ui-promotion`, was built. Brad then resumed work on design/13 itself (2026-10-27 onward): Jev and Claude wired in, charts, timelines, and lesson cards with real thumbnails. On 2026-12-01 the feature/26 rebuild was shipped to production by mistake (#59, PR #67). Brad: "this isn't it." The real experience was recovered from design/13 plus an unpushed commit and a stash on Brad's Mac, and is assembled at `c884ef5` (draft PR #68, for reference only; it never merges).

Brad, 2026-12-01: "fast track the promotion of this into feature branches. Go through the process and get this out the door."

The scope of THIS spec is limited to rebuilding the homepage experience at `c884ef5` on a fresh branch off `main`, on main's current Eddie (0.81), and replacing the homepage that shipped in #67.

## 1. What it is

The resources homepage as a concierge. A banner asks "Get help with AI & Design Systems!" with one search field. The visitor types a question and the page composes an answer view above the collection: a one-paragraph summary, course video lesson cards with real thumbnails, glossary definitions, a dated resource timeline, and, when the question calls for it, a chart, table, tabs or stat row. Three engines produce the same declarative view spec: on-device rules (default, nothing leaves the browser), Jev, and Claude. The renderer only draws components in the Eddie catalog. The full collection stays below as server-rendered HTML.

## 2. Who it's for

Students of the AI & Design Systems course and anyone who lands on resources.aianddesign.systems looking for help with a specific problem. Also Brad, TJ and Ian, who demo it as the live example of the Chapter 5 material.

## 3. Goals

- A visitor asks a question in plain words and gets the most useful lessons, terms and links in one view, without knowing how the collection is organised.
- Lesson cards show the real published thumbnail for every lesson that has one.
- A visitor can choose who reads their question (on-device, Jev, or Claude) and can see which one answered, how long it took, and why they are seeing the view.
- The page that ships is the one Brad has been building, not a reinterpretation of it.
- The banner carries the AI & Design Systems visualization behind the question (amended 2026-12-01): `ed-r-visualzzz` with the course site's tuned `aiDesignSystems` share URL in the band's `background` slot, behind `ed-band`'s `scrim` so the type reads at every frame (masking hid the visual in a band this short).
- With JavaScript off, or with Jev and Claude unavailable, the page still works: the collection renders and the on-device engine answers.

## 4. Non-goals

- **The bottom-right hover "click to copy" prompter.** Brad asked for it to be removed; it is not carried over.
- Runtime theme switching (`scripts/build-themes.js`, `css/themes.generated.css`), the pixels demo, and the chameleon conductor. Not part of the experience at `c884ef5`'s homepage.
- Converging the renderer onto `eddie-render` and the `a2ui-eddie` contract that #67 used. Worth doing; filed as a follow-up, not done here.
- Upstreaming the concierge, adaptive stage and constellation into `eddie-recipes`. Filed as recipe requests, not done here.
- The Keep AI on the Rails demos, the glossary page, and the Notion and Slack sync. Main's versions stay untouched, apart from the lesson and resource data the homepage reads.
- Anything that announces the launch.

## 5. User flows

### Flow A — Ask a question (on-device)

1. The visitor opens the homepage and sees the banner, the search field, and the collection.
2. They type "How do I keep AI on the rails of our design system?" and press Enter or Search.
3. An answer view appears above the collection: summary, lesson cards with thumbnails, glossary terms, a timeline of resources.
4. A line under the field says on-device rules produced it and how long it took.
5. Clear returns the page to the plain collection.

### Flow B — Ask Jev or Claude

1. The visitor opens "More options" and picks Jev or Claude. Each option says what it does with the question.
2. They ask. The page says it is waiting on the chosen engine.
3. The view arrives in the same shapes. The attribution line names the engine, model and elapsed time; the run evidence is one disclosure away.
4. If the engine fails, is rate-limited, or returns something off-catalog, the on-device view is shown and the page says so.

### Flow C — Browse

1. The visitor ignores the field and uses the source, type and tag filters on the collection, or opens "Explore by topic" for the topic graph.

## 6. Data model

No database. Build-time data only:

- `_data/resources/` — resource links synced from Notion (existing).
- `_data/lessons/` — lesson pointers: title, number, chapter, Thinkific URL, presenters, tags, summary. Never transcripts.
- `_data/lessonThumbnails.json` — lesson id → published thumbnail URL on media.bradfrost.com.
- `_data/catalog.json` — the component catalog generated from eddie-brain; the renderer refuses anything not in it.
- `/intel.json` — the machine-readable corpus the engines rank over.

The visitor's engine choice is remembered in the browser's local storage. Questions sent to Jev or Claude go through `netlify/functions/compose.mjs` and are not stored by the site.

## 7. Deployment model

| Environment | Hosting | Persistence | Notes |
|-------------|---------|-------------|-------|
| Local dev   | `npm start` with the compose middleware, or `npm run demo` | none | Needs `ANTHROPIC_API_KEY` and `JEV_API_KEY` in `.env` for the live engines; on-device needs nothing |
| Production  | Netlify (site + one function, `compose`) | none | Needs `ANTHROPIC_API_KEY` and `JEV_API_KEY` in the Netlify site env. Without a key, that engine falls back to on-device and says so |

Compose takes 7–9s with Claude (measured 2026-09-02). Netlify's default synchronous function timeout is 10s. The rate limit and daily cap are in-memory per function instance.

## 8. Tech decisions

BFW default stack: Eleventy, Eddie, Netlify, vanilla JS. Specifics:

- **Rebuilt off main, not merged.** design/13 shares no git history with main and design branches never merge (§5.3). Files are ported from `c884ef5` onto main's tree and adapted.
- **Eddie 0.81, not 0.60.** design/13 is on Eddie 0.60; main is on 0.81. Every Eddie tag the ported recipes use is looked up in eddie-brain and updated to the 0.81 API.
- **The ported recipes stay project-local** as `ed-r-c-concierge`, `ed-r-c-adaptive-stage` and `ed-r-c-constellation` (light-DOM Lit, tokens only), as they are on design/13. This is a recorded deviation from "no custom components in consumer projects"; recipe requests are filed upstream as part of this work.
- **design/13's own renderer replaces #67's `js/adaptive/` and `eddie-render` homepage wiring.** Fastest faithful path to the experience Brad built. Convergence is a follow-up issue.
- **`@anthropic-ai/sdk` is added** for the compose function. Model defaults to the function's own setting; overridable by env.
- **Kept from #67:** per-page title, description and canonical in `head.njk`; dropping link-less Notion rows; the launch tests that still apply.

## 9. Accessibility requirements

WCAG 2.1 AA baseline. Specific attention:

- The engine choice is a real radio group; keyboard focus survives a result update.
- The answer view is announced to assistive tech when it arrives and when it falls back.
- Lesson thumbnails are decorative beside a linked title (`alt=""`); a missing thumbnail keeps its space and says "Preview coming soon".
- The topic graph has a text equivalent (the collection); charts have a table or text equivalent.
- Nothing overflows at 375px wide.
- Motion respects `prefers-reduced-motion`.

## 10. Open questions

1. **RESOLVED (Brad, 2026-12-01, decision card): Jev and Claude are live for the public wherever the Netlify keys are set.** Original question: Are Jev and Claude live for the public on day one, or does production ship on-device only with the two engines shown once the keys, a raised function timeout, and a durable rate limit are in place? Live engines spend Brad's API money per question from anyone on the internet. The build supports either; the default in this spec is that an engine without a key in the Netlify env is simply not offered.
2. **Lesson cards link to Thinkific lessons that non-students can't open** (#61). Ship as is, or does the card say "for students" first?
3. **RESOLVED 2026-12-01:** the visualization is Eddie's `ed-r-visualzzz` running `aiDesignSystems`, as on aianddesign.systems. The original banner markup was never committed, so this branch recomposes it; Brad confirms on the preview.

## 11. Success criteria

- The homepage on the deploy preview matches `c884ef5`'s homepage (screenshots side by side at 1440px and 375px), minus the prompter, on Eddie 0.81.
- Asking "How do I keep AI on the rails of our design system?" on-device returns a view with lesson cards whose thumbnails load.
- With keys present, Jev and Claude each return an accepted view with attribution; with keys absent, the engine is not offered or falls back with a visible notice.
- No undefined `ed-*` elements, no console errors, no horizontal overflow at 375px.
- `npm run build` and `npm test` pass, including the thumbnail, adaptive and launch tests.
- The Rails demos and glossary pages on main render as before.
- Brad looks at the deploy preview and says "that's it" before the PR merges.

---

*This template is from `@brad-frost-web/bfw-process`. Do not remove the frontmatter.*
