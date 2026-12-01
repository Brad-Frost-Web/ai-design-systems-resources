# AI & Design Systems Resources

A curated, living collection of resources about AI and design systems — built as a public companion to the [AI & Design Systems course](https://aianddesign.systems).

The site serves as a trusted reference where practitioners can find quality articles, tools, case studies, and terminology while working through real challenges: design system slots, MCP servers, AI tooling, token pipelines, and more.

**Live site:** [aianddesign.systems](https://aianddesign.systems)

---

## What's here

| Section | Status | Description |
|---|---|---|
| **Resources** | Live | ~300 curated articles, videos, and tools |
| **Glossary** | Live | 145 key terms from the course, its community, and the field |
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

- Node.js 22.18+ (tested with Node 24)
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

For the question-driven homepage with the live engines:

```bash
npm run demo
```

Open `http://127.0.0.1:8888/`, expand **More options**, and choose an **Engine**.
On-device needs nothing. Claude needs `ANTHROPIC_API_KEY` and Jev needs
`JEV_API_KEY` in `.env`; without a key that engine falls back to the on-device
view and says so. `npm start` mounts the same compose handler on loopback.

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

## The homepage concierge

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

- **Banner** — `ed-band` with `ed-r-visualzzz` (the course site's
  `aiDesignSystems` animation) in its `background` slot, masked around the type.
- **In production** — the compose function runs on Netlify and needs
  `ANTHROPIC_API_KEY` and `JEV_API_KEY` in the site environment. Its rate limit
  (8 asks a minute per visitor, 400 a day per function instance) is in memory.

The three `ed-r-c-*` recipes are project-local and promoted from
`archive/design-13-chameleon-resources` plus Brad's later work (#71). The
homepage that shipped briefly in #67 (`js/adaptive/`, `eddie-render`) was
replaced by this one.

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

**Automated sync** — `npm run sync` fetches the Notion resources database and writes/updates markdown files in `_data/resources/`. The sync runs twice daily in production (via Netlify scheduled function). It is non-destructive: manually added or enriched files are not overwritten.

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
| `NOTION_TOKEN` | For sync only | Notion integration secret |
| `NOTION_DATABASE_ID` | For sync only | ID of the resources Notion database |

These are only needed if you're running `npm run sync` locally. The site builds fine without them — it reads the already-synced markdown files in `_data/resources/`.

---

## Roadmap

See [open issues](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues) for the full backlog. Highlights:

- [#10](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/10) Resource relationship graph
- [#9](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/9) AI-powered contextual search
- [#8](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/8) Typeahead search
- [#3](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/3) Links section
- [#13](https://github.com/Brad-Frost-Web/ai-design-systems-resources/issues/13) Adaptive / sentient UI

---

## License

ISC
