/**
 * <ed-r-c-adaptive-stage> — project-local recipe: the generative UI surface.
 *
 * Renders an A2UI-shaped message list (beginRendering → surfaceUpdate →
 * dataModelUpdate) emitted by whichever agent composed it: the on-device
 * heuristics or Claude behind the Netlify compose function. The renderer
 * doesn't care which. It walks the surface's flat adjacency list from the
 * root, binds each component to the data model, and maps it onto Eddie —
 * and only Eddie. Anything outside the catalog (which itself came from
 * eddie-brain) is named and refused, visibly. An agent can only ask for
 * what the design system offers; that constraint is the whole trick.
 *
 * Good manners: a one-paragraph summary always leads; the stage shows its
 * reasoning ("why am I seeing this?"), wears its engine and confidence on
 * its sleeve, and the raw messages + the catalog are one disclosure away.
 */
import { LitElement, html, nothing } from "lit";
import {keyed} from "lit/directives/keyed.js";
import { FALLBACK_CATALOG, freshness } from "../intent-engine.js";

const CHAPTER_VARIANT = ["accent-1", "accent-2", "accent-3", "accent-4", "accent-5", "accent-6", "accent-7", "accent-8"];

function domainOf(url) {
	try {
		return new URL(url).hostname.replace(/^www\./, "");
	} catch {
		return "";
	}
}

function shortDate(iso) {
	if (!iso) return "";
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function clip(text, n = 160) {
	if (!text) return "";
	return text.length > n ? `${text.slice(0, n).replace(/\s+\S*$/, "")}…` : text;
}

export class EdRCAdaptiveStage extends LitElement {
	static properties = {
		_spec: { state: true },
		_settling: { state: true },
		busy: { type: Boolean, reflect: true },
		busyLabel: { type: String },
	};

	createRenderRoot() {
		return this;
	}

	constructor() {
		super();
		this._spec = null;
		this._intel = null;
		this._failedThumbnails = new Set();
		this._data = { lessons: {}, resources: {}, terms: {} };
		this._settling = false;
		this.busy = false;
		this.busyLabel = "Asking Claude to compose a view…";
	}

	/** Public entry: hand the stage a spec (A2UI messages) + the corpus. */
	show(spec, intel) {
		this._intel = intel;
		this._catalog = intel?.catalog?.nodes?.length ? intel.catalog.nodes.map((n) => n.node) : FALLBACK_CATALOG;
		const dm = spec.messages?.find((m) => m.dataModelUpdate)?.dataModelUpdate?.contents;
		this._data = { lessons: {}, resources: {}, terms: {}, ...(dm || {}) };
		// Diffusion-flavored settle: content arrives displaced, then resolves.
		// Pure CSS (see _adaptive.scss); reduced-motion gets an instant render.
		this._settling = true;
		this._spec = spec;
		this.busy = false;
		this.hidden = false;
		// setTimeout rather than requestAnimationFrame: rAF never fires in a
		// hidden tab, which would leave the nodes parked at opacity 0.
		setTimeout(() => {
			this._settling = false;
		}, 40);
		setTimeout(() => {
			// Keep arrow-key navigation in the engine radio group uninterrupted.
			if (!document.activeElement?.closest("ed-radio-field")) this.querySelector(".ed-r-c-stage__heading")?.focus();
		}, 60);
	}

	/* ---------------------------------------------------------------------- */
	/* Data binding                                                            */
	/* ---------------------------------------------------------------------- */

	_lesson(id) {
		return this._data.lessons[id];
	}
	_resource(id) {
		return this._data.resources[id];
	}
	_term(slug) {
		return this._data.terms[slug];
	}
	_surface() {
		return this._spec?.messages?.find((m) => m.surfaceUpdate)?.surfaceUpdate;
	}
	_component(id) {
		return this._surface()?.components?.find((c) => c.id === id);
	}

	/* ---------------------------------------------------------------------- */
	/* Shared pieces                                                           */
	/* ---------------------------------------------------------------------- */

	/** Topic tags as links into the collection's tag filter. */
	_topicTags(tags, limit = 3) {
		return (tags || []).slice(0, limit).map(
			(t) => html`<ed-tag behavior="link" size="sm"><a href="/?tag=${encodeURIComponent(t)}#collection">${t}</a></ed-tag>`,
		);
	}

	_recommendedTag() {
		return html`<ed-tag text="Recommended" variant="brand" size="sm"></ed-tag>`;
	}

	_freshnessTag(created) {
		const f = freshness(created);
		if (!f.label) return nothing;
		return html`<ed-tag text=${f.label} variant=${f.hot ? "success" : nothing} size="sm"></ed-tag>`;
	}

	/** Media is decorative beside the linked title; missing previews keep their space. */
	_lessonThumbnail(lesson) {
		const original = lesson.thumbnail;
		if (!original || this._failedThumbnails.has(original)) {
			return html`<div slot="header" class="ed-r-c-lesson__placeholder">
				<ed-icon name="play" aria-hidden="true"></ed-icon>
				<span class="ed-r-c-lesson__placeholder-label">Preview coming soon</span>
			</div>`;
		}
		const variant = (width) => original.replace("/objects/", `/_image/v1/${width}/webp/objects/`);
		return keyed(original, html`<ed-image slot="header" aspectRatio="16/9">
			<img src=${original}
				srcset=${[320, 640, 1024].map((width) => `${variant(width)} ${width}w`).join(", ")}
				sizes="(max-width: 857px) 240px, (max-width: 1086px) 28vw, 304px"
				width="1920" height="1080" alt="" loading="lazy" decoding="async"
				@error=${(event) => {
					const image = event.currentTarget;
					// A transformation outage can still use the verified original.
					if (image.hasAttribute("srcset")) {
						image.removeAttribute("srcset");
						image.src = original;
					} else {
						this._failedThumbnails.add(original);
						this.requestUpdate();
					}
				}}>
		</ed-image>`);
	}

	/** One linked lesson per card; shared by video results and chapter tabs. */
	_lessonCard(id, { compact = true } = {}) {
		const l = this._lesson(id);
		if (!l) return nothing;
		const presenters = (l.presenters || []).join(" & ");
		return html`
			<ed-card class="ed-r-c-lesson">
				${this._lessonThumbnail(l)}
				<p class="ed-r-c-lesson__eyebrow">
					${l.chapter ? html`<ed-tag text=${l.chapter} iconName="play" size="sm"></ed-tag>` : nothing}
				</p>
				<ed-heading variant="title-default" tagName="h4">
					<a href=${l.url} target="_blank" rel="noopener">${l.title}</a>
				</ed-heading>
				${presenters ? html`<p class="ed-r-c-lesson__meta">with ${presenters}</p>` : nothing}
				${l.summary ? html`<p class="ed-r-c-lesson__excerpt">${clip(l.summary, compact ? 260 : 400)}</p>` : nothing}
			</ed-card>
		`;
	}

	/** A horizontal, scroll-snapping strip of cards — the compact shape. */
	_strip(items, render, label) {
		return html`<ul class="ed-r-c-strip" role="list" aria-label=${label}>
			${items.map((item) => html`<li class="ed-r-c-strip__item">${render(item)}</li>`)}
		</ul>`;
	}

	_stripHeading(text, count, hint) {
		return html`<div class="ed-r-c-strip__heading">
			<ed-heading variant="title-sm" tagName="h3">${text}</ed-heading>
			<span class="ed-r-c-strip__meta">${count} ${hint}</span>
		</div>`;
	}

	/* ---------------------------------------------------------------------- */
	/* Nodes                                                                   */
	/* ---------------------------------------------------------------------- */

	_renderNode(node) {
		if (!node) return nothing;
		if (node.component === "Column") {
			const children = (node.children || []).map((id) => this._component(id));
			const { framing, paragraphs } = this._claudeFraming(children);
			// Keep all model caveats, plus the run credit, in one branded info alert.
			return html`${paragraphs.length ? html`<div class="ed-r-c-stage__node">
				<ed-alert tagName="h3" heading="Ol' Claude Says..." iconName="claude">
					<ed-text-passage>${paragraphs.map((text) => html`<p>${text}</p>`)}</ed-text-passage>
					<p class="ed-r-c-stage__credit"><em>${this._engineSummary(this._spec.engine || {})}</em></p>
				</ed-alert>
			</div>` : nothing}${children.filter((child) => !framing.includes(child)).map(
				(child) => html`<div class="ed-r-c-stage__node">${this._renderNode(child)}</div>`,
			)}`;
		}
		if (!this._catalog.includes(node.component)) {
			// The guardrail, visibly enforced: unknown components don't render,
			// they get named and refused.
			return html`<ed-alert variant="warning" tagName="h3" heading="“${node.component}” is not in the catalog">
				<ed-text-passage size="sm">
					<p>
						The renderer only speaks the design system. Whatever asked for this got politely
						declined — that's the point.
					</p>
				</ed-text-passage>
			</ed-alert>`;
		}
		const p = node.props || {};
		switch (node.component) {
			case "summary":
				return this._renderSummary(p);
			case "videoGrid":
				return this._renderVideoGrid(p);
			case "definition":
				return this._renderDefinition(p);
			case "resourceTimeline":
				return this._renderTimeline(p);
			case "table":
				return this._renderTable(p);
			case "tabs":
				return this._renderTabs(p);
			case "barChart":
				return this._renderChart(p);
			case "statRow":
				return this._renderStats(p);
			case "note":
				return html`<ed-alert tagName="h3" heading=${p.heading || "A note"}>
					<ed-text-passage size="sm"><p>${p.text}</p></ed-text-passage>
				</ed-alert>`;
		}
		return nothing;
	}

	_renderSummary(p) {
		return html`
			<div class="ed-r-c-summary">
				<ed-text-passage capLinelength>
					<p>${p.text}</p>
				</ed-text-passage>
			</div>
		`;
	}

	_renderVideoGrid(p) {
		const items = (p.items || []).filter((id) => this._lesson(id));
		if (!items.length) return nothing;
		return html`
			${this._stripHeading("Course Video Lessons", items.length, items.length === 1 ? "lesson" : "lessons")}
			${this._strip(items, (id) => this._lessonCard(id), "Course Video Lessons")}
		`;
	}

	/**
	 * Glossary terms as a compact strip: term, a clipped definition, the first
	 * lesson it's taught in, and a link to the full entry. Dictionary-entry
	 * styling (rule on the left, tinted) keeps it distinct from a link card.
	 */
	_renderDefinition(p) {
		const terms = (p.terms || []).map((s) => this._term(s)).filter(Boolean);
		if (!terms.length) return nothing;
		return html`
			${this._stripHeading("From the course glossary", terms.length, terms.length === 1 ? "term" : "terms")}
			${this._strip(
				terms,
				(t) => html`
					<article class="ed-r-c-definition">
						<p class="ed-r-c-definition__eyebrow">
							<span>Glossary</span>
							${t.status === "in-progress" ? html`<ed-tag variant="info" text="In progress" size="sm"></ed-tag>` : nothing}
						</p>
						<ed-heading variant="title-sm" tagName="h4">
							<a href="/glossary/#${t.slug}">${t.term}</a>
						</ed-heading>
						<ed-text-passage size="sm"><p>${clip(t.definition, 150)}</p></ed-text-passage>
						${t.lessons?.length
							? html`<p class="ed-r-c-definition__label">
									Taught in
									<a href=${t.lessons[0].url} target="_blank" rel="noopener">${t.lessons[0].number ? `${t.lessons[0].number} ` : ""}${t.lessons[0].title}</a>${t.lessons.length > 1 ? ` and ${t.lessons.length - 1} more` : ""}
							  </p>`
							: nothing}
					</article>
				`,
				"Glossary terms",
			)}
		`;
	}

	_renderTimeline(p) {
		const items = (p.items || []).filter((id) => this._resource(id));
		if (!items.length) return nothing;
		return html`
			<ed-heading variant="title" tagName="h3">${p.heading || "From the collection"}</ed-heading>
			<ed-timeline>
				${items.map((id) => {
					const r = this._resource(id);
					return html`<ed-r-timeline-node-link
						text=${r.title}
						href=${r.url}
						datetime=${r.created ?? nothing}
						date=${shortDate(r.created) || nothing}
						meta=${domainOf(r.url) || nothing}
						headingTagName="h4"
					>
						<div class="resource-tags">
							${r.essential ? this._recommendedTag() : nothing}
							${this._freshnessTag(r.created)}
							${r.type ? html`<ed-tag text=${r.type} size="sm"></ed-tag>` : nothing}
							${this._topicTags(r.tags)}
						</div>
						${r.summary ? html`<ed-text-passage size="sm"><p>${clip(r.summary, 220)}</p></ed-text-passage>` : nothing}
					</ed-r-timeline-node-link>`;
				})}
			</ed-timeline>
		`;
	}

	_renderTable(p) {
		const items = (p.items || []).filter((id) => this._resource(id));
		if (!items.length) return nothing;
		return html`
			<ed-heading variant="title" tagName="h3">Links &amp; Resources</ed-heading>
			<ed-table variant="zebra" hoverRows fullWidth label="Links and resources">
				<ed-table-header>
					<ed-table-row>
						<ed-table-header-cell>Resource</ed-table-header-cell>
						<ed-table-header-cell>Type</ed-table-header-cell>
						<ed-table-header-cell>Topics</ed-table-header-cell>
						<ed-table-header-cell>Added</ed-table-header-cell>
						<ed-table-header-cell>Recommended</ed-table-header-cell>
					</ed-table-row>
				</ed-table-header>
				<ed-table-body>
					${items.map((id) => {
						const r = this._resource(id);
						return html`<ed-table-row>
							<ed-table-cell><strong><a href=${r.url} target="_blank" rel="noopener">${r.title}</a></strong></ed-table-cell>
							<ed-table-cell>${r.type || "—"}</ed-table-cell>
							<ed-table-cell><div class="resource-tags resource-tags--flush">${this._topicTags(r.tags, 4)}</div></ed-table-cell>
							<ed-table-cell>${shortDate(r.created) || "—"}</ed-table-cell>
							<ed-table-cell>${r.essential ? this._recommendedTag() : ""}</ed-table-cell>
						</ed-table-row>`;
					})}
				</ed-table-body>
			</ed-table>
		`;
	}

	_renderTabs(p) {
		const groups = (p.groups || []).map((g) => ({ ...g, items: (g.items || []).filter((id) => this._lesson(id)) })).filter((g) => g.items.length);
		if (!groups.length) return nothing;
		return html`
			<ed-heading variant="title" tagName="h3">${p.heading || "By chapter"}</ed-heading>
			<ed-tabs>
				${groups.map(
					(g, i) => html`<ed-tab href="tab-${i}" label=${g.label}>
						${this._strip(g.items, (id) => this._lessonCard(id), g.label)}
					</ed-tab>`,
				)}
			</ed-tabs>
		`;
	}

	_renderChart(p) {
		const data = { labels: p.labels || [], datasets: (p.datasets || []).map((d) => ({ label: d.label, values: d.values })) };
		if (!data.labels.length) return nothing;
		return html`
			<ed-heading variant="title" tagName="h3">${p.heading || "By the numbers"}</ed-heading>
			<ed-r-bar-chart
				.data=${data}
				orientation=${p.orientation || "vertical"}
				chartLabel=${p.chartLabel || p.heading || "Chart"}
			></ed-r-bar-chart>
		`;
	}

	_renderStats(p) {
		const counts = this._intel?.counts || {};
		const e = this._spec.engine || {};
		const remote = ["claude", "jev"].includes(e.kind) || Boolean(e.attempted);
		let stats;
		if (p.stats === "collection" || !p.counts) {
			stats = [
				{ label: "Resources", value: counts.resources ?? 0, meta: `whole collection · ${counts.essential ?? 0} essential` },
				{ label: "Course lessons", value: counts.lessons ?? 0, meta: "whole collection · video pointers" },
				{ label: "Glossary terms", value: counts.terms ?? 0, meta: "whole collection · glossary" },
			];
		} else {
			stats = [
				{ label: "Lessons matched", value: p.counts.lessons ?? 0, meta: "course videos, weighted first" },
				{ label: "Resources matched", value: p.counts.resources ?? 0, meta: `of ${counts.resources ?? 0} in the collection` },
				{ label: "Round trips", value: remote ? 1 : 0, meta: remote ? `your ask went to ${e.attempted || e.label}` : "no server saw your ask" },
			];
		}
		return html`<ed-grid variant="3up">
			${stats.map(
				(s) => html`<ed-grid-item>
					<ed-r-stat-card label=${s.label} meta=${s.meta} headingTagName="h4">${s.value}</ed-r-stat-card>
				</ed-grid-item>`,
			)}
		</ed-grid>`;
	}

	/* ---------------------------------------------------------------------- */
	/* Disclosure panels                                                       */
	/* ---------------------------------------------------------------------- */

	_renderTrace() {
		const e = this._spec.engine || {};
		if (!e.trace?.length) return nothing;
		return html`<li>
			Claude consulted eddie-brain live:
			<ul>
				${e.trace.map(
					(t) => html`<li><code>${t.tool}</code>(${t.input ? JSON.stringify(t.input) : ""})${t.result ? html` → ${clip(t.result, 140)}` : ""}</li>`,
				)}
			</ul>
		</li>`;
	}

	_renderCatalogPanel() {
		const cat = this._intel?.catalog;
		if (!cat?.nodes?.length) return nothing;
		return html`<ed-accordion-panel>
			<span slot="header">The catalog — what the engine may ask for (from eddie-brain)</span>
			<ed-text-passage size="sm">
				<p>
					These are the only shapes the renderer will build. The list wasn't typed by hand: it was generated by
					asking <strong>${cat.server}</strong> at <code>${cat.source}</code> for each component's intent and
					guidelines (${shortDate(cat.generated)}). The design system's documented DOs and DON'Ts are what
					the engine chooses from — the same guidance a human would read, made machine-readable.
				</p>
			</ed-text-passage>
			<ed-table variant="zebra" fullWidth label="Component catalog">
				<ed-table-header>
					<ed-table-row>
						<ed-table-header-cell>Shape</ed-table-header-cell>
						<ed-table-header-cell>Eddie components</ed-table-header-cell>
						<ed-table-header-cell>When the engine reaches for it</ed-table-header-cell>
						<ed-table-header-cell>Eddie says: do</ed-table-header-cell>
						<ed-table-header-cell>Eddie says: don't</ed-table-header-cell>
					</ed-table-row>
				</ed-table-header>
				<ed-table-body>
					${cat.nodes.map(
						(n) => html`<ed-table-row>
							<ed-table-cell><code>${n.node}</code></ed-table-cell>
							<ed-table-cell>${n.components.join(", ")}</ed-table-cell>
							<ed-table-cell>${n.use}</ed-table-cell>
							<ed-table-cell>${n.eddie?.use?.[0] ? clip(n.eddie.use[0], 140) : "—"}</ed-table-cell>
							<ed-table-cell>${n.eddie?.dontUse?.[0] ? clip(n.eddie.dontUse[0], 140) : "—"}</ed-table-cell>
						</ed-table-row>`,
					)}
				</ed-table-body>
			</ed-table>
		</ed-accordion-panel>`;
	}

	/** Model-written summary/note children that render inside the Claude alert. */
	_claudeFraming(children) {
		const framing = this._spec?.engine?.kind === "claude"
			? children.filter((child) => ["summary", "note"].includes(child?.component)) : [];
		const paragraphs = [...new Set(framing.map((child) => child.props?.text?.trim()).filter(Boolean))];
		return { framing, paragraphs };
	}

	_engineSummary(engine) {
		if (engine.failureReason) return `Local rules generated these results; ${engine.attempted === "jev" ? "Jev" : "Claude"} couldn’t complete the request. See run evidence for details.`;
		if (engine.attempted) return `Local preview while ${engine.attempted === "jev" ? "Jev" : "Claude"} generates results.`;
		const elapsed = engine.latencyMs != null ? ` in ${(engine.latencyMs / 1000).toFixed(engine.latencyMs < 1000 ? 2 : 1)}s` : "";
		if (engine.kind === "jev") return `${(engine.model || "Jev").replace(/^jev-/i, "Jev ").replace(/\.0$/, "")} generated these results${elapsed}.`;
		if (engine.kind === "claude") return `${(engine.model || "Claude").replace(/^claude-(sonnet|opus|haiku)-/i, (_, family) => `Claude ${family[0].toUpperCase()}${family.slice(1)} `).replace(/(\d)-(\d)$/, "$1.$2")} generated these results${elapsed}${engine.trace?.length ? " with eddie-brain" : ""}.`;
		return `On-device rules generated these results${elapsed}; no AI model used.`;
	}

	render() {
		if (this.busy && !this._spec) {
			return html`<div class="ed-r-c-stage__busy" role="status">
				<ed-loading-indicator></ed-loading-indicator>
				<span>${this.busyLabel}</span>
			</div>`;
		}
		if (!this._spec) return nothing;

		const spec = this._spec;
		const root = this._component("root");
		const e = spec.engine || {};
		return html`
			<div class="ed-r-c-stage ${this._settling ? "ed-r-c-stage--settling" : "ed-r-c-stage--settled"}">
				<div aria-live="polite" class="ed-u-is-vishidden">Assembled a view for “${spec.ask || "your lens"}”.</div>
				<h2 class="ed-r-c-stage__heading ed-u-is-vishidden" tabindex="-1">Results for “${spec.ask}”</h2>
				${root?.component === "Column" && this._claudeFraming((root.children || []).map((id) => this._component(id))).paragraphs.length
					? nothing
					: html`<p class="ed-r-c-stage__engine">${this._engineSummary(e)}</p>`}
				${spec.evaluation?.window ? html`<ed-text-passage size="sm"><p>${spec.evaluation.window.label} · ${spec.evaluation.candidates.resources} resource ${spec.evaluation.candidates.resources === 1 ? "candidate" : "candidates"}. Dates mean added to this collection.</p></ed-text-passage>` : nothing}

				${this.busy
					? html`<div class="ed-r-c-stage__busy" role="status">
							<ed-loading-indicator></ed-loading-indicator>
							<span>${this.busyLabel}</span>
					  </div>`
					: nothing}

				<div class="ed-r-c-stage__surface">${this._renderNode(root)}</div>

				<ed-accordion class="ed-r-c-stage__meta">
					<ed-accordion-panel>
						<span slot="header">How this view was built — run evidence</span>
						<ed-text-passage size="sm">
							<ul>
								<li>Engine: ${e.label}${e.model ? ` (${e.model})` : ""} — ${e.detail || ""}</li>
								${spec.summary && !this._component("summary") ? html`<li>${spec.summary}</li>` : nothing}
								${spec.reasoning.map((r) => html`<li>${r}</li>`)}
								${this._renderTrace()}
								<li>
									${["claude", "jev"].includes(e.kind) ? "Model-reported" : "Heuristic"} confidence: ${Math.round(spec.confidence * 100)}%. This is not a measured accuracy score.
								</li>
								<li>
									This demo saves no interaction history. It selects collection metadata; it does not read or fact-check linked articles. Everything in it also lives in
									<a href="#collection">the whole collection</a> below.
								</li>
							</ul>
						</ed-text-passage>
						${keyed(spec, html`<ed-code language="json">${JSON.stringify({question:spec.ask, engine:e, ...spec.evaluation, components:this._surface()?.components.filter(n=>n.component !== "Column").map(n=>n.component)}, null, 2)}</ed-code>`)}
					</ed-accordion-panel>
					<ed-accordion-panel>
						<span slot="header">The messages — the agent speaks JSON, not code (A2UI-shaped)</span>
						<ed-text-passage size="sm">
							<p>
								Three messages, in A2UI's own vocabulary: <code>beginRendering</code> names the surface,
								<code>surfaceUpdate</code> is a flat adjacency list of components and ids, and
								<code>dataModelUpdate</code> carries the records those components bind to. The agent emitted
								structure and ids; the corpus supplied the data; Eddie supplied the rendering. Swap the engine
								and this contract doesn't change.
							</p>
						</ed-text-passage>
						${keyed(spec, html`<ed-code language="json">${JSON.stringify(spec.messages, null, 2)}</ed-code>`)}
					</ed-accordion-panel>
					${this._renderCatalogPanel()}
				</ed-accordion>
			</div>
		`;
	}
}

customElements.define("ed-r-c-adaptive-stage", EdRCAdaptiveStage);
