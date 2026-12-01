# AI & Design Systems Resources

A curated, living collection of resources about AI and design systems — built as a public companion to the [AI & Design Systems course](https://aianddesign.systems).

The site serves as a trusted reference where practitioners can find quality articles, tools, case studies, and terminology while working through real challenges: design system slots, MCP servers, AI tooling, token pipelines, and more.

**Live site:** [aianddesign.systems](https://aianddesign.systems)

---

## What's here

| Section | Status | Description |
|---|---|---|
| **Resources** | Live | ~330 curated articles, videos, and tools, with human-flagged essential reading |
| **Course lessons** | Live | Pointers to ~185 published course videos (title, chapter, presenter, summary, link — never transcripts) |
| **Glossary** | Live | 127 key terms extracted from course transcripts, wired to lessons |
| **Adaptive explorer** | In progress | Ask a question; the page composes an answer from Eddie components (A2UI-shaped spec, catalog from eddie-brain, optional Claude engine) |
| **Links** | Planned | Course-specific and community links by chapter |
| **Timeline** | Planned | Resources along a time axis |
| **Graph** | In progress | Knowledge graph of resource relationships |

---

## Tech stack

- **[Eleventy v3](https://www.11ty.dev/)** — static site generator; templates in Nunjucks (`.njk`)
- **[Eddie design system](https://github.com/Brad-Frost-Web/eddie-design-system)** — Brad Frost Web's design system; Lit-based web components (`@brad-frost-web/eddie-web-components`), assembled recipes (`@brad-frost-web/eddie-recipes`), and design tokens (`@brad-frost-web/eddie-design-tokens`)
- **SCSS + PostCSS** — component-level partials in `css/components/`, compiled via `sass` then processed by `postcss`
- **esbuild** — bundles `js/components.js` and `js/scripts.js` as part of the Eleventy `before` hook
- **Notion** — primary content store; resources are scraped and synced via a Notion integration
- **Netlify** — hosting and deploys

---

## Local development

### Prerequisites

- Node.js 22.18+ (local demo tested on Node 24)
- npm 9+

### Setup

```bash
git clone git@github.com:Brad-Frost-Web/ai-design-systems-resources.git
cd ai-design-systems-resources
npm install
```

Copy the environment file and fill in your Notion credentials (only needed if you're running the sync script):

```bash
cp .env.example .env
# edit .env and add your NOTION_TOKEN and NOTION_DATABASE_ID
```

### Run locally

```bash
npm start
```

This runs three processes in parallel:
- `eleventy --serve` — builds the site and watches for changes (live reload at `http://localhost:8080`)
- `sass --watch` — compiles SCSS to a temp CSS file
- `postcss --watch` — processes the temp CSS into the final `css/styles.css`

### Build for production

```bash
npm run build
```

---

## Project structure

```
.
├── _data/                  # Eleventy global data
│   ├── nav.js              # Primary nav items (live vs. placeholder)
│   ├── resources/          # One .md file per resource (auto-synced + manual)
│   ├── resources.js        # Loads and sorts resources at build time
│   ├── glossary/           # One .md file per glossary term
│   └── glossary.js         # Loads and sorts glossary terms at build time
├── _includes/              # Nunjucks partials and layouts
│   ├── base.njk            # Root layout (doc shell, head, site header)
│   ├── site-header.njk     # Eddie header + primary nav
│   ├── head.njk            # <head> with meta, canonical, stylesheet
│   └── *.njk               # Resource card, toolbar, category list, etc.
├── css/
│   ├── styles.scss         # Entry point — imports all partials
│   ├── base/               # Reset, tokens, typography, body
│   └── components/         # Per-component SCSS partials
├── js/
│   ├── components.js       # Imports all Eddie web components (esbuild entry)
│   └── scripts.js          # Site behaviour (mobile nav toggle, etc.)
├── scripts/
│   └── sync-notion.js      # Pulls resources from Notion into _data/resources/
├── eleventy.config.js      # Eleventy configuration + esbuild hook
├── glossary.njk            # /glossary/ page
└── index.html              # / (resources) page
```

---

## The adaptive explorer

The homepage search is a small generative UI: an agent composes a view from a
fixed catalog of design-system components instead of returning a results list.

- **Catalog** — `npm run build:catalog` asks eddie-brain (`ds.bradfrost.com/mcp`)
  for each component's intent and guidelines and writes `_data/catalog.json`.
  The renderer refuses anything not in it.
- **Engine (on-device)** — `js/intent-engine.js` turns an ask into A2UI-shaped
  messages (`beginRendering`, `surfaceUpdate`, `dataModelUpdate`) with
  deterministic heuristics. No server sees the ask.
- **Engine (Claude, opt-in)** — `netlify/functions/compose.mjs` sends the same
  catalog plus a compact corpus digest to Claude and returns the same spec.
  Needs `ANTHROPIC_API_KEY`; run locally with `npm run demo` (port 8888).
  A second toggle lets Claude consult eddie-brain live via the MCP connector.
- **Engine (Jev, opt-in)** — the same compose function uses `JEV_API_KEY`
  to choose typed presentation/perspective decisions. It passes those decisions
  into the existing intent engine; the renderer and message contract stay the same.
  Decisions below 70% confidence keep the on-device result with a visible fallback label.
- **Renderer** — `js/recipes/adaptive-stage.js` maps components onto Eddie:
  summary, videoGrid, definition, resourceTimeline, table, tabs, barChart,
  statRow, note.

### Resume this demo

Continue on `design/13-chameleon-resources`. Brad explicitly resumed this design
branch on October 27; the previous promotion note is historical. The replacement
`feature/26-a2ui-promotion` remains saved, but is not the active demo. AI Rails is
preserved separately on `feature/33-rails-visual-sibling` at `bc49195`.

```sh
npm ci
npm run demo
```

Open `http://127.0.0.1:8888/`, expand **More options**, and choose **Engine**.
The default on-device path makes no model call. Claude and Jev use `.env` keys
only in the local server. The loopback server calls the existing Netlify function;
`netlify dev` remains supported. Restart the demo after server changes.

Try `Figma Console MCP`, `Compare MCP resources`, `MCP learning path`, and
`How many course lessons per chapter?`. The existing messages, catalog,
reasoning, theme controls, and topic graph remain in place. The recording-only
hover prompter remains on desktop and is hidden on narrow screens so it cannot
cover the controls.

Verification on October 27: eight tests pass (`npm test`), build passes, live
Jev comparison rendered in 0.52s, and live Claude comparison rendered in 25.1s.
On-device learning-path tabs work with arrow keys; chart layout fits at 375px.
Saved engine selection survives reload. Requests time out and preserve the local
view; invalid nodes, cyclic structure, and invented record IDs are rejected.
Charts and displayed counts are calculated from the corpus, never model numbers.
The homepage, original recipes, catalog and locked Eddie versions are retained.

This is still the exploratory `a2ui-eddie/0.2` teaching contract, not a claim of
compliance with the latest A2UI protocol. The optional live Eddie Brain toggle
is retained; its remote MCP call was not reverified in this correction.
Production promotion, rate-limit durability, existing dependency advisories,
and broader accessibility remediation remain outside this local demo correction.
Eddie's static check reports only the existing unclassed prompter list item;
runtime behavior is covered separately by browser checks.

## How lessons get added

`npm run sync:lessons` pulls every published lesson (rows with a Thinkific URL)
from the Notion Transcripts database into `_data/lessons/`, one file per
lesson. Needs `NOTION_API_KEY` (the Transcripts database must be shared with
the integration) and optionally `NOTION_LESSONS_DATABASE_ID`. Only pointers
are synced — transcripts stay in Notion.

### Lesson thumbnails

`_data/lessonThumbnails.json` maps stable Notion page IDs to the published
clean stills on `media.bradfrost.com`. It is a public-only extract of the
course Drive kit's `AI and Design Systems/Assets/thumbnail-kit/published-thumbnails.json`.
The loader joins by Notion ID, so lesson syncs and title changes preserve images.
Refresh this mapping when the thumbnail kit publishes new lesson images; no
local Drive paths, credentials, or video files belong in the site.

The shared lesson card uses Eddie's media slot, lazy responsive WebP images,
and the original JPG if transformation fails. Missing or unavailable images
show “Preview coming soon” while the lesson link stays usable. Current coverage:
184 of 185 lessons; 4.50's missing export intentionally has a placeholder.
This reuses the lesson loader, intelligence index, and shared card renderer;
no separate gallery, duplicate lesson records, or new component is needed.

## How resources get added

Resources flow in two ways:

**Slack ingestion incident (October 27):** The former importer was a Claude Cowork scheduled task whose last recorded run was September 2. GitHub authentication and an interactive fallback approval prevented its final runs from publishing. It was not registered in bf-brain. See the [investigation and proposed owned replacement](docs/research/2026-10-resource-ingestion.md). Slack backfill and the replacement worker are not yet running.

**Notion sync** — `npm run sync:pull` reads the Notion resources database and writes/updates markdown files in `_data/resources/`. The GitHub Actions workflow is scheduled every six hours and opens a rolling sync PR for review. It does not ingest Slack. Source-marked local records are preserved. `npm run sync` is the separate two-way command and can write local records back to Notion; it is not used by the scheduled workflow on this design branch.

**Manual** — Add a `.md` file directly to `_data/resources/`. Frontmatter shape:

```yaml
---
title: "Article Title"
url: "https://example.com/article"
description: "One-sentence description."
date: "2026-01-15"
category: curated        # curated | community | course
tags:
  - mcp
  - design-tokens
source:
  type: slack            # slack | manual | notion
  channel: "#design-systems"
---

Optional body text with more detail about the resource.
```

---

## Contributing

We welcome contributions from the community. The workflow is straightforward:

### 1. Find or create an issue

Browse [open issues](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues) and pick one that interests you. If you have an idea that isn't tracked, open an issue first so we can discuss it before you build.

### 2. Create a feature branch

We use git-flow. Branch off `develop`, not `main`:

```bash
git checkout develop
git pull origin develop
git checkout -b feature/your-feature-name
```

### 3. Make your changes and open a PR

Push your branch and open a pull request against `develop`. Keep PRs focused — one feature or fix per PR. In your PR description, reference the issue it closes (`Closes #N`).

`main` is protected and requires a PR review before merging. Direct pushes to `main` are blocked.

### Adding resources

If you want to add resources to the collection, add them to the Notion database or open a PR with new `.md` files in `_data/resources/`. See the frontmatter shape above.

### Notes

- Use your **personal email** (not a work email) for commits, since this project is outside your employer's scope
- No pressure — contributions should be curiosity- and enthusiasm-driven
- Ping the team in Slack when you start picking up an issue

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `NOTION_API_KEY` | For sync only | Notion integration secret (`NOTION_TOKEN` also accepted) |
| `NOTION_DATABASE_ID` | For sync only | ID of the resources Notion database |
| `NOTION_LESSONS_DATABASE_ID` | For lesson sync | ID of the Transcripts database (defaults to the AI & DS one) |
| `ANTHROPIC_API_KEY` | For the Claude engine | Used by `netlify/functions/compose.mjs`; locally via `npm run demo` or `netlify dev` |
| `JEV_API_KEY` | For the Jev engine | Existing credential name; never `TYPESAFE_API_KEY` |
| `COMPOSE_MODEL`, `JEV_MODEL` | Optional | Defaults `claude-sonnet-5-5` and `jev-latest` |
| `DEMO_PORT` | Optional | Local demo port, default 8888 |
| `COMPOSE_DAILY_CAP`, `COMPOSE_PER_MINUTE` | Optional | Abuse limits for the compose function (defaults 400 / 8) |

Sync credentials are needed only for syncing; provider keys are needed only for live composition. The site builds fine without them — it reads the already-synced markdown files in `_data/resources/`.

---

## Roadmap

See [open issues](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues) for the full backlog. Highlights:

- [#10](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/10) Resource relationship graph
- [#9](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/9) AI-powered contextual search
- [#8](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/8) Typeahead search
- [#3](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/3) Links section
- [#13](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/13) Adaptive UI

---

## License

ISC


## Demo freshness and run evidence (October 27, 2026)

Continue on `design/13-chameleon-resources`. The original renderer, nine shapes, topic graph, theme controls and A2UI inspector remain in place.

Claude's framing now uses one Eddie info alert titled “Ol' Claude Says...”. The prompt keeps coverage limitations in the summary; the renderer also gathers any extra notes into that same alert without dropping caveats. Exact duplicate paragraphs are removed. The text remains a live response, not a fixed example.

The requested Claude brand mark is absent from Eddie icons 0.60.0 and the checked 0.72.1 release. As a provider-brand asset exception, `images/claude-symbol.svg` retains the symbol path from the [official Claude wordmark](https://claude.com), retrieved October 27. Eleventy adds it to the installed Eddie 0.60.0 sprite, consumed through Eddie's supported `DS_ICON_URL` / alert `iconName` APIs. Components and icon styling stay Eddie-owned; the mark inherits the alert's token color. No component is forked.

Design Systems Collective retains its original record ID and date, with the corrected title and only community/publication tags. Its `source: editorial` marker uses the existing sync preservation rule so a pull cannot restore the mistaken name and 35 tags. This is a local editorial correction; the Notion source has not been changed.

- **Engine lives first under More options.** Radio choices include their descriptions; resource freshness is in the same disclosure. Result attribution is one compact sentence. On-device means deterministic browser rules, with no local AI model. Claude makes a live composition request using the collection metadata and component catalog. Jev makes a live typed presentation/perspective decision; the local composer selects records. Keys stay on the server (`ANTHROPIC_API_KEY`, `JEV_API_KEY`).
- **Your literal question is sent.** Suggested prompts are examples; typed variations are no longer rewritten to a scripted prompt.
- **Run evidence** shows the exact question, model, provider response ID when available, server run ID, Claude token usage, Jev decisions, corpus revision, date window, candidates and validation result. Rejected Jev responses retain their decision/confidence receipt. Confidence is model-reported or heuristic, not an accuracy evaluation.
- **Freshness is explicit.** `npm run sync:pull` reads the resources Notion database without writing to it, records a source-check receipt, and supports its current multi-select Type property. Run `npm run build` afterward and reload the browser. Main's current glossary/resource files were brought into this design branch; lessons remain the existing published pointers.
- **Date requests filter before model composition and again at validation.** “In the last month” means the past 30 UTC days; bare “last month” means the previous calendar month. The range is shown. These are dates added to the collection, not publication dates. Undated glossary terms are excluded; lessons enter a date query only when explicitly requested.
- The corpus renders/counts each public URL once, merging metadata from duplicate source files. Mail-app URLs and non-HTTP links are excluded. Corpus revisions prevent a stale client from hydrating a newer server's selection.

Current Notion check: October 27; latest Notion entry: October 19. The local corpus contains only one October resource, **which is not evidence of complete October coverage**. Its Slack imports stop at August 30 (last import commit August 31). A Notion check cannot certify Slack freshness: More options now reports each source separately, with Slack coverage unverified until a bounded backfill has a receipt. Neither live engine fetches or fact-checks linked articles.

The October 27 [scheduled Notion run](https://github.com/Brad-Frost-Web/ai-design-systems-resources/actions/runs/40502566066) read Notion successfully but failed to push with `stale info`: the checkout fetched only main, leaving no remote rolling-branch SHA for its implicit lease. The design branch workflow now fetches that SHA and uses an explicit lease, preserving concurrent-update protection, and stages its Notion-only receipt. A local bare-repository reproduction verified the original failure, successful corrected push, and rejection of a concurrent stale writer. This workflow fix is not deployed; the design branch does not run or merge it into main. Slack ingestion remains a separate missing-data issue.

Validation: `npm test` (17 tests), `npm run build`, and live local-browser requests. The Claude alert was checked at 1440px and 375px with no browser console errors; the official symbol and existing play/menu/chevron icons render. Local ranking excludes Design Systems Collective from MCP/token searches and includes it for community/publication. Independent Spec and Standards reviews found no blockers. Eddie source validation reported only the existing tag-class errors and unrelated markup warnings; no finding targets the new alert. The Eddie `ed-code` content-refresh issue has a local keyed-remount workaround; its upstream report is drafted in `docs/drafts/eddie-code-refresh-issue.md` pending publication approval.
