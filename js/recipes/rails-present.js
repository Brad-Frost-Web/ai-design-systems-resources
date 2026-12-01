import "@brad-frost-web/eddie-web-components/components/viz-legend/viz-legend.js";
import "@brad-frost-web/eddie-web-components/components/icon/icon.js";
import { beatsFor, onStage, clampBeat, stepFrom } from "./rails-present-beats.mjs";

/**
 * Present mode for the Rails lab (#33, 2026-11-30). The lab's own cards stay
 * exactly as they are; this draws Eddie's diagram language around them:
 * colour = category (with a key in words), every edge one colour and
 * directed, loops as curved edges, and motion that means one thing each
 * (draw, appear, step, pulse, travel). The lab's own sections sit around the
 * stage: AI dev concepts above; the Eddie layer and bfw-process below. Every
 * item there keeps its words and shows or hides its description on click.
 * Leaders run from those items to the step that uses them. A stepped build
 * with Previous/Next; nothing autoplays.
 */
const SVG = "http://www.w3.org/2000/svg";
const LOOP = 24; // headroom above the cards, in stage units
const PAD = 48; // breathing room around the camera's subject

const svgEl = (name, attrs = {}) => {
	const el = document.createElementNS(SVG, name);
	for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
	return el;
};
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export class RailsPresent {
	constructor(lab) {
		this.lab = lab;
		this.config = JSON.parse(lab.querySelector("[data-present-config]").textContent);
		this.scroll = lab.querySelector("[data-pipeline-scroll]");
		this.list = lab.querySelector(".ed-r-rails-lab__pipeline");
		this.cards = [...this.list.children].map(li => {
			const key = li.dataset.piece || "entry";
			li.dataset.presentKey = key;
			li.dataset.category = this.config.categoryOf[key] || "ai";
			const loop = !!li.querySelector('.ed-r-rails-lab__connector ed-icon[name="refresh-cw"]');
			return {
				key, li,
				in: li.dataset.in === undefined ? 0 : Number(li.dataset.in),
				out: li.dataset.out === undefined ? undefined : Number(li.dataset.out),
				loop,
				uses: (li.dataset.uses || "").split(" ").filter(Boolean),
				title: li.querySelector("ed-heading")?.textContent.trim() || "",
			};
		});
		this.items = this.cards.map(({ key, in: inn, out }) => ({ key, in: inn, out }));
		this.lastRung = this.config.levels.length - 1;
		this.drawn = new Set();
	}

	get active() { return this.lab.hasAttribute("data-presenting"); }

	open(rung = this.lab.rung, beat = 0) {
		if (this.active) return;
		this.returnFocus = document.activeElement;
		this.lab.setAttribute("data-presenting", "");
		document.documentElement.classList.add("ed-r-rails-present-root");
		this.lab.querySelectorAll("[data-present-chrome]").forEach(el => el.hidden = false);
		this.buildStage();
		this.buildLayers();
		this.drawn.clear();
		const spectrum = this.lab.querySelector(".ed-r-rails-lab__spectrum");
		this.lab.style.setProperty("--ed-r-rails-present-top", `${spectrum.offsetHeight}px`);
		this.go(rung, beat);
		this.lab.querySelector("[data-present-next]")?.focus({ focusVisible: false });
		this.resize = new ResizeObserver(() => this.layout(false));
		this.resize.observe(this.scroll);
		this.resize.observe(this.list);
		this.onClick = e => this.toggleFromClick(e);
		this.lab.addEventListener("click", this.onClick, true);
		document.fonts?.ready.then(() => this.layout(false));
	}

	close() {
		if (!this.active) return;
		this.resize?.disconnect();
		this.lab.removeAttribute("data-presenting");
		document.documentElement.classList.remove("ed-r-rails-present-root");
		this.lab.querySelectorAll("[data-present-chrome]").forEach(el => el.hidden = true);
		this.cards.forEach(({ li }) => { li.removeAttribute("data-stage"); li.style.removeProperty("--ed-r-rails-present-delay"); });
		// Put the list back where the lab keeps it, as the lab left it.
		this.tour?.cancel();
		this.list.style.removeProperty("margin-block-start");
		this.scroll.append(this.list);
		this.world?.remove();
		this.world = null;
		this.lab.removeEventListener("click", this.onClick, true);
		clearTimeout(this.leaderTimer);
		cancelAnimationFrame(this.overlayFrame);
		this.teardownLayers();
		this.lab.querySelector("[data-present-live]").textContent = "";
		if (document.fullscreenElement) document.exitFullscreen?.();
		const url = new URL(location.href);
		url.searchParams.delete("present"); url.searchParams.delete("beat");
		history.replaceState(null, "", url);
		this.lab.setRung(this.rung);
		this.returnFocus?.focus?.();
	}

	/** The stage: a world the camera moves over, holding the real list and the line layer. */
	buildStage() {
		this.world = document.createElement("div");
		this.world.className = "ed-r-rails-present__world";
		this.svg = svgEl("svg", { class: "ed-r-rails-present__lines", "aria-hidden": "true" });
		this.world.append(this.list, this.svg);
		this.scroll.append(this.world);
		const legend = this.lab.querySelector("[data-present-legend]");
		// The cards name their own actor (Human, AI agent…), so the key carries lines only.
		legend.items = [{ label: "Flow", line: "real" }];
	}

	/**
	 * The lab's own sections, moved around the stage while presenting and put
	 * back on exit: AI dev concepts above, the Eddie layer and bfw-process below.
	 * Each item gets a show/hide control on its own name; nothing is reworded.
	 */
	buildLayers() {
		const bands = [...this.lab.querySelectorAll(".ed-r-rails-lab__band")];
		this.homes = bands.map(band => { const mark = document.createComment("rails-band"); band.before(mark); return [mark, band]; });
		this.layerTop = document.createElement("div");
		this.layerTop.className = "ed-r-rails-present__layer ed-r-rails-present__layer--top";
		this.layerBottom = document.createElement("div");
		this.layerBottom.className = "ed-r-rails-present__layer ed-r-rails-present__layer--bottom";
		this.layerTop.append(bands[0]);
		this.layerBottom.append(...bands.slice(1));
		this.scroll.before(this.layerTop);
		this.scroll.after(this.layerBottom);
		this.leaderSvg = svgEl("svg", { class: "ed-r-rails-present__leaders", "aria-hidden": "true" });
		this.wireSvg = svgEl("svg", { class: "ed-r-rails-present__wires", "aria-hidden": "true" });
		this.scroll.parentElement.append(this.wireSvg, this.leaderSvg);
		// Lift the packages out of their accordion while presenting, so the Eddie
		// layer reads as two matching rows (name and description on the left,
		// boxes centred on the right) and the connectors have both ends.
		this.lifted = [];
		for (const accordion of this.layerBottom.querySelectorAll("ed-accordion")) {
			const panel = accordion.querySelector("ed-accordion-panel");
			if (!panel) continue;
			const parts = [...panel.children];
			const homes = parts.map(part => { const mark = document.createComment("rails-lifted"); part.before(mark); return [mark, part]; });
			accordion.before(...parts);
			accordion.hidden = true;
			accordion.parentElement.dataset.presentRow = "";
			this.lifted.push({ accordion, homes });
		}
		this.layerBottom.querySelectorAll(".ed-r-rails-lab__brain-intro").forEach(el => { el.parentElement.dataset.presentRow = ""; });
		this.onLayerScroll = () => this.redrawOverlays();
		[this.layerTop, this.layerBottom].forEach(layer => layer.addEventListener("scroll", this.onLayerScroll, { passive: true }));

		// Every item with a description: its name becomes the control that shows or hides it.
		this.toggles = [];
		const add = (item, heading, descriptions, existing) => {
			let button = existing;
			if (!button) {
				button = document.createElement("button");
				button.type = "button";
				button.className = "ed-r-rails-present__toggle";
				heading.dataset.presentOriginal = heading.innerHTML;
				button.innerHTML = `${heading.innerHTML}<ed-icon name="chevron-down"></ed-icon>`;
				heading.replaceChildren(button);
			} else {
				button.dataset.presentTitle = button.title;
				button.title = "";
			}
			button.dataset.presentToggle = String(this.toggles.length);
			this.toggles.push({ item, heading, button, descriptions, created: !existing });
		};
		this.lab.querySelectorAll(".ed-r-rails-lab__concept").forEach(item =>
			add(item, item.querySelector("ed-heading"), [item.querySelector("[data-description]")], item.querySelector("[data-concept-toggle]")));
		this.lab.querySelectorAll(".ed-r-rails-lab__band .ed-r-rails-lab__package").forEach(item =>
			add(item, item.querySelector("ed-heading"), [item.querySelector("ed-text-passage")]));
		const process = this.lab.querySelector('.ed-r-rails-lab__band[data-piece="cfg-process"]');
		if (process) add(process, process.querySelector("ed-heading"), [process.querySelector(".ed-r-rails-lab__rail > ed-text-passage")]);
		this.overrides = new Map();
		this.applyToggles();
	}

	teardownLayers() {
		for (const t of this.toggles || []) {
			if (t.created) { t.heading.innerHTML = t.heading.dataset.presentOriginal; delete t.heading.dataset.presentOriginal; }
			else { t.button.title = t.button.dataset.presentTitle || ""; delete t.button.dataset.presentToggle; t.button.removeAttribute("aria-expanded"); }
			t.descriptions.forEach(d => d && (d.hidden = false));
			t.item.removeAttribute("data-open");
		}
		this.toggles = [];
		for (const [mark, band] of this.homes || []) { mark.replaceWith(band); }
		this.homes = [];
		this.lab.querySelectorAll("[data-connected], [data-stage]").forEach(el => { el.removeAttribute("data-connected"); el.removeAttribute("data-stage"); });
		for (const { accordion, homes } of this.lifted || []) {
			homes.forEach(([mark, part]) => mark.replaceWith(part));
			accordion.hidden = false;
		}
		this.lifted = [];
		this.lab.querySelectorAll("[data-present-row]").forEach(el => el.removeAttribute("data-present-row"));
		this.layerTop?.remove(); this.layerBottom?.remove(); this.leaderSvg?.remove(); this.wireSvg?.remove();
	}

	/** Show or hide one item's description; the lab's own "all descriptions" toggle stays a lab-view thing. */
	toggleFromClick(e) {
		const button = e.target.closest?.("[data-present-toggle]");
		if (!button || !this.active) return;
		e.stopPropagation();
		e.preventDefault();
		const i = Number(button.dataset.presentToggle);
		this.overrides.set(i, !this.isOpen(i));
		this.applyToggles();
	}

	/** Show or hide every description at once (the D key). */
	toggleAll() {
		const all = this.toggles.some((_, i) => !this.isOpen(i));
		this.toggles.forEach((_, i) => this.overrides.set(i, all));
		this.applyToggles();
	}

	/**
	 * Concepts and Eddie pieces follow their connections: open while a line
	 * reaches them, closed otherwise. A click (or D) overrides that until the
	 * next beat. bfw-process has no lines to it, so it opens only on a click.
	 */
	isOpen(i) {
		if (this.overrides.has(i)) return this.overrides.get(i);
		const t = this.toggles[i];
		return t.item.matches(".ed-r-rails-lab__concept, .ed-r-rails-lab__package") && t.item.hasAttribute("data-connected");
	}

	applyToggles() {
		this.toggles.forEach((t, i) => {
			const open = this.isOpen(i);
			t.descriptions.forEach(d => d && (d.hidden = !open));
			t.button.setAttribute("aria-expanded", String(open));
			t.item.toggleAttribute("data-open", open);
		});
		this.redrawOverlays();
	}

	go(rung, beat) {
		const lastBeat = beatsFor(rung, this.items).length - 1;
		this.rung = Math.min(Math.max(Number(rung) || 0, 0), this.lastRung);
		this.beat = clampBeat(beat === "last" ? lastBeat : beat, beatsFor(this.rung, this.items).length);
		if (this.lab.rung !== this.rung) { this.syncing = true; this.lab.setRung(this.rung); this.syncing = false; }
		const url = new URL(location.href);
		url.searchParams.set("present", "");
		url.searchParams.set("rung", this.rung);
		url.searchParams.set("beat", this.beat);
		history.replaceState(null, "", url.toString().replace("present=&", "present&").replace(/present=$/, "present"));
		this.render();
	}

	step(delta) {
		const next = stepFrom(this.rung, this.beat, delta, this.items, this.lastRung);
		if (next) this.go(next.rung, next.beat);
	}

	render() {
		const beats = beatsFor(this.rung, this.items);
		const beat = beats[this.beat];
		const stage = new Set(onStage(this.rung, this.beat, this.items));
		const level = this.config.levels[this.rung];
		const q = sel => this.lab.querySelector(sel);
		q("[data-present-count]").textContent = `${this.beat + 1} / ${beats.length}`;
		const atStart = this.rung === 0 && this.beat === 0;
		const atEnd = this.rung === this.lastRung && this.beat === beats.length - 1;
		q("[data-present-prev]").toggleAttribute("disabled", atStart);
		q("[data-present-next]").toggleAttribute("disabled", atEnd);
		this.lab.dataset.beat = beat.kind;

		// Cards: on stage, arriving, changing, or waiting off stage (kept in the row so nothing jumps).
		const changing = new Set(beat.kind === "change" ? beat.keys : []);
		for (const card of this.cards) {
			let state = stage.has(card.key) ? "on" : "off";
			if (beat.kind === "add" && beat.key === card.key) state = "new";
			if (changing.has(card.key)) state = "changed";
			card.li.dataset.stage = state;
		}
		// Section items: arriving at this level appear on the intro; the items a
		// focused step uses are marked connected, with leaders drawn to them.
		const fresh = this.sectionItems().filter(el => Number(el.dataset.in) === this.rung && !el.hidden);
		this.sectionItems().forEach(el => el.toggleAttribute("data-stage", false));
		if (beat.kind === "intro") fresh.forEach(el => el.dataset.stage = "new");
		const focusKeys = beat.kind === "add" ? [beat.key] : beat.kind === "change" ? beat.keys : [];
		const uses = new Set(this.cards.filter(c => focusKeys.includes(c.key)).flatMap(c => c.uses));
		this.sectionItems().forEach(el => el.toggleAttribute("data-connected", uses.has(el.dataset.piece)));
		this.overrides = new Map();
		this.applyToggles();
		this.fresh = fresh;
		this.announce(beat, level);
		this.layout(true);
	}

	/** The lab's concept, Eddie and bfw-process pieces, as moved around the stage. */
	sectionItems() {
		return [...this.lab.querySelectorAll(".ed-r-rails-present__layer [data-piece]")];
	}

	announce(beat, level) {
		const live = this.lab.querySelector("[data-present-live]");
		const card = key => this.cards.find(c => c.key === key)?.title;
		const nodes = (this.fresh || []).map(el => el.querySelector("ed-heading")?.textContent.trim()).filter(Boolean);
		const text = {
			intro: `Level ${this.rung + 1}: ${level.title}. ${level.adds}${nodes.length ? ` Adds ${nodes.join(", ")}.` : ""}`,
			add: `Added step: ${card(beat.key)}.`,
			change: `Changed at this level: ${(beat.keys || []).map(card).join(", ")}.`,
			run: `The whole process at level ${this.rung + 1}.`,
		}[beat.kind];
		live.textContent = text;
	}

	/** Measure the laid-out stage, then draw lines and move the camera. */
	layout(animate) {
		if (!this.world) return;
		const box = el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
		const listTop = LOOP;
		this.list.style.marginBlockStart = `${listTop}px`;
		const shown = this.cards.filter(c => !c.li.hidden);
		const boxes = new Map(shown.map(c => [c.key, box(c.li)]));
		const listH = Math.max(...shown.map(c => boxes.get(c.key).h), 0);
		const listW = this.list.scrollWidth;
		const worldH = listTop + listH + PAD;
		this.world.style.width = `${listW}px`;
		this.world.style.height = `${worldH}px`;
		this.svg.setAttribute("width", listW);
		this.svg.setAttribute("height", worldH);
		this.svg.setAttribute("viewBox", `0 0 ${listW} ${worldH}`);
		const live = this.cards.filter(c => ["on", "new", "changed"].includes(c.li.dataset.stage) && !c.li.hidden);
		this.camera(live, boxes, listTop, listH, animate);
		this.draw(live, boxes, listTop, listH, animate);
		// Leaders cross from the sections to the stage, so they're drawn once the camera has settled.
		clearTimeout(this.leaderTimer);
		this.leaderSvg.replaceChildren();
		const settle = !reduced() ? (parseFloat(getComputedStyle(this.world).transitionDuration) || 0) * 1000 + 40 : 0;
		this.leaderTimer = setTimeout(() => this.drawLeaders(animate), (this.tour ? this.tourMs + 900 : 0) + settle);
	}

	/** Lines that sit over the sections move with them: redraw on the next frame. */
	redrawOverlays() {
		if (!this.active) return;
		cancelAnimationFrame(this.overlayFrame);
		this.overlayFrame = requestAnimationFrame(() => { this.drawWires(); if (this.leaderSvg?.querySelector("g")) this.drawLeaders(false); });
	}

	/**
	 * Connectors in the Eddie section: each eddie-brain file points down at the
	 * packages it indexes (file → package), so lines run from the steps down
	 * through the layers. Directed, one colour, clipped to the section as it scrolls.
	 */
	drawWires() {
		if (!this.wireSvg) return;
		const area = this.scroll.parentElement.getBoundingClientRect();
		const clip = this.layerBottom.getBoundingClientRect();
		this.wireSvg.setAttribute("viewBox", `0 0 ${area.width} ${area.height}`);
		this.wireSvg.replaceChildren();
		const defs = svgEl("defs");
		const clipPath = svgEl("clipPath", { id: "ed-r-rails-present-wire-clip" });
		clipPath.append(svgEl("rect", { x: clip.left - area.left, y: clip.top - area.top, width: clip.width, height: clip.height }));
		// An open box's description is never crossed by a line: mask the boxes out.
		const mask = svgEl("mask", { id: "ed-r-rails-present-wire-mask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: area.width, height: area.height });
		mask.append(svgEl("rect", { x: 0, y: 0, width: area.width, height: area.height, fill: "white" }));
		for (const open of this.layerBottom.querySelectorAll(".ed-r-rails-lab__package[data-open]")) {
			const r = open.getBoundingClientRect();
			mask.append(svgEl("rect", { x: r.left - area.left, y: r.top - area.top, width: r.width, height: r.height, fill: "black" }));
		}
		defs.append(clipPath, mask);
		const layer = svgEl("g", { "clip-path": "url(#ed-r-rails-present-wire-clip)", mask: "url(#ed-r-rails-present-wire-mask)" });
		this.wireSvg.append(defs, layer);
		const rects = new Map();
		const find = id => rects.has(id) ? rects.get(id) : rects.set(id, measure(id)).get(id);
		const measure = id => {
			const el = this.layerBottom.querySelector(`[data-piece="${id}"]`);
			if (!el || el.hidden) return null;
			const r = el.getBoundingClientRect();
			return r.width ? r : null;
		};
		// Spread each end along its chip's edge, in left-to-right order, so lines don't pile onto one point.
		const pairs = Object.entries(this.config.wires || {}).flatMap(([file, pkgs]) => pkgs.map(pkg => [find(file), find(pkg)]))
			.filter(([to, from]) => to && from);
		const slot = (rect, others) => {
			const sorted = others.slice().sort((a, b) => a.left - b.left);
			return r => rect.left + rect.width * (sorted.indexOf(r) + 1) / (sorted.length + 1) - area.left;
		};
		for (const [to, from] of pairs) {
			{
				const x1 = slot(from, pairs.filter(([, f]) => f === from).map(([t]) => t))(to);
				const y1 = from.top - area.top;
				const x2 = slot(to, pairs.filter(([t]) => t === to).map(([, f]) => f))(from);
				const y2 = to.bottom - area.top;
				const mid = (y1 + y2) / 2;
				const g = svgEl("g", { class: "ed-r-rails-present__wire" });
				// Down the layers: from the brain's file into the package it indexes.
				g.append(svgEl("path", { d: `M${x2},${y2} C${x2},${mid} ${x1},${mid} ${x1},${y1 - 12}` }));
				g.append(svgEl("path", { d: "M0,0 L-12,-6 L-12,6 Z", transform: `translate(${x1} ${y1}) rotate(90)`, class: "ed-r-rails-present__arrowhead" }));
				layer.append(g);
			}
		}
	}

	/** Quiet leaders from each connected section item to the focused step that uses it. */
	drawLeaders(animate) {
		if (!this.active) return;
		const beat = beatsFor(this.rung, this.items)[this.beat];
		const focusKeys = beat.kind === "add" ? [beat.key] : beat.kind === "change" ? beat.keys : [];
		const area = this.scroll.parentElement.getBoundingClientRect();
		const frame = this.scroll.getBoundingClientRect();
		this.leaderSvg.setAttribute("viewBox", `0 0 ${area.width} ${area.height}`);
		this.leaderSvg.replaceChildren();
		this.drawWires();
		// A leader passing an open Eddie box goes behind it, never across its words.
		const mask = svgEl("mask", { id: "ed-r-rails-present-leader-mask", maskUnits: "userSpaceOnUse", x: 0, y: 0, width: area.width, height: area.height });
		mask.append(svgEl("rect", { x: 0, y: 0, width: area.width, height: area.height, fill: "white" }));
		for (const open of this.layerBottom.querySelectorAll(".ed-r-rails-lab__package[data-open]")) {
			const r = open.getBoundingClientRect();
			mask.append(svgEl("rect", { x: r.left - area.left, y: r.top - area.top, width: r.width, height: r.height, fill: "black" }));
		}
		const defs = svgEl("defs");
		defs.append(mask);
		this.leaderSvg.append(defs);
		for (const card of this.cards.filter(c => focusKeys.includes(c.key) && !c.li.hidden)) {
			const c = card.li.getBoundingClientRect();
			// A step reaches Eddie through the brain's files; the files are wired to
			// the packages they index, so no leader runs from a step to a package.
			for (const el of this.sectionItems().filter(el => el.hasAttribute("data-connected") && !el.dataset.piece.startsWith("pkg-"))) {
				const r = el.getBoundingClientRect();
				if (!r.width) continue;
				const above = r.bottom <= frame.top + 1;
				const x1 = r.left + r.width / 2 - area.left, y1 = (above ? r.bottom : r.top) - area.top;
				const x2 = Math.min(Math.max(c.left + c.width / 2, frame.left), frame.right) - area.left;
				const y2 = Math.min(Math.max(above ? c.top : c.bottom, frame.top), frame.bottom) - area.top;
				// The line leaves the step and runs out into the layer it draws on,
				// its arrowhead riding the tip into the item.
				const drawIn = animate && !reduced();
				const g = svgEl("g", { class: `ed-r-rails-present__leader${drawIn ? " is-drawing is-riding" : ""}` });
				const end = above ? y1 + 12 : y1 - 12, mid = (y2 + end) / 2;
				const line = svgEl("path", { d: `M${x2},${y2} C${x2},${mid} ${x1},${mid} ${x1},${end}`, pathLength: "1" });
				const head = svgEl("path", { d: "M0,0 L-12,-6 L-12,6 Z", transform: `translate(${x1} ${y1}) rotate(${above ? -90 : 90})`, class: "ed-r-rails-present__leader-end" });
				if (!el.matches(".ed-r-rails-lab__package[data-open]")) g.setAttribute("mask", "url(#ed-r-rails-present-leader-mask)");
				g.append(svgEl("circle", { cx: x2, cy: y2, r: "4", class: "ed-r-rails-present__leader-end" }), line, head);
				this.leaderSvg.append(g);
				if (drawIn) this.ride(line, head);
			}
		}
	}

	draw(live, boxes, listTop, listH, animate) {
		const beat = beatsFor(this.rung, this.items)[this.beat];
		this.svg.replaceChildren();
		const midY = key => boxes.get(key).y + boxes.get(key).h / 2;
		const fresh = new Set();
		const addPath = (key, d, cls, label, labelAt, tip) => {
			const isNew = animate && !this.drawn.has(key) && !reduced();
			// A directed edge draws in by script so its arrowhead can ride the tip;
			// anything else (labels) uses the CSS draw class.
			const g = svgEl("g", { class: `${cls}${isNew ? " is-drawing" : ""}${isNew && tip ? " is-riding" : ""}` });
			const line = svgEl("path", { d, pathLength: "1" });
			g.append(line);
			// The arrowhead: closed, the edge's colour, at the target, pointing the way the line arrives.
			if (tip) {
				const [x, y, angle] = tip;
				const head = svgEl("path", { d: "M0,0 L-12,-6 L-12,6 Z", transform: `translate(${x} ${y}) rotate(${angle})`, class: "ed-r-rails-present__arrowhead" });
				g.append(head);
				if (isNew) this.ride(line, head);
			}
			if (label) {
				const text = svgEl("text", { x: labelAt[0], y: labelAt[1], "text-anchor": "middle", class: "ed-r-rails-present__edge-label" });
				text.textContent = label;
				g.append(text);
			}
			this.svg.append(g);
			fresh.add(key);
			return g;
		};
		// Forward edges between consecutive cards on stage: one colour, directed, orthogonal.
		// A step that sends work back for revision gets a recycle instead: two
		// arcs between the pair, one each way, so the back-and-forth reads as a
		// cycle without a label.
		const flow = [];
		for (let i = 1; i < live.length; i++) {
			const a = boxes.get(live[i - 1].key), b = boxes.get(live[i].key);
			const y = Math.min(midY(live[i - 1].key), midY(live[i].key));
			const key = `${live[i - 1].key}>${live[i].key}`;
			if (live[i].loop && live[i].key !== "feedback") {
				// Two mirror-image circular arcs in the ordinary gap: each runs from one
				// card's edge to the other's, its arrowhead's tip on the target edge and
				// the line stopping at the arrowhead's base.
				const x1 = a.x + a.w + 4, x2 = b.x - 4, chord = x2 - x1;
				const sag = chord * 0.32, spread = 5;
				const r = (chord * chord / 4 + sag * sag) / (2 * sag);
				const arc = (sx, sy, tx, ty, up) => {
					const cx = (sx + tx) / 2, cy = sy + (up ? 1 : -1) * (r - sag);
					const a0 = Math.atan2(sy - cy, sx - cx), a1 = Math.atan2(ty - cy, tx - cx);
					const sweep = Math.sign(Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)));
					const ae = a1 - sweep * (12 / r);
					const ex = cx + r * Math.cos(ae), ey = cy + r * Math.sin(ae);
					const angle = Math.atan2(ty - ey, tx - ex) * 180 / Math.PI; // along the arrowhead's own chord, so it sits on the curve
					return [`M${sx},${sy} A${r},${r} 0 0 ${sweep > 0 ? 1 : 0} ${ex},${ey}`, [tx, ty, angle]];
				};
				const [over, overTip] = arc(x1, y - spread, x2, y - spread, true);
				const [back, backTip] = arc(x2, y + spread, x1, y + spread, false);
				flow.push(over);
				addPath(`edge:${key}`, over, "ed-r-rails-present__edge ed-r-rails-present__edge--cycle", "", null, overTip);
				addPath(`cycle:${key}`, back, "ed-r-rails-present__edge ed-r-rails-present__edge--cycle", "", null, backTip);
				continue;
			}
			const d = `M${a.x + a.w},${y} L${b.x - 12},${y}`;
			flow.push(d);
			addPath(`edge:${key}`, d, "ed-r-rails-present__edge", "", null, [b.x, y, 0]);
		}
		// Travel: on the run beat, a dot rides each edge in order. Stops after one lap (2.2.2).
		if (beat.kind === "run" && !reduced()) {
			flow.forEach((d, i) => {
				const dot = svgEl("circle", { r: "7", class: "ed-r-rails-present__traveller" });
				dot.style.offsetPath = `path("${d}")`;
				// Pace the flow with the camera's ride, so the dot is always in frame.
				dot.style.animationDelay = this.tourMs ? `${(this.tourMs / flow.length) * i}ms` : `calc(var(--ed-theme-animation-viz-step) * ${i * 0.5})`;
				this.svg.append(dot);
			});
		}
		// Remember what's drawn so only genuinely new lines draw in next time.
		this.drawn = new Set([...fresh].filter(key => !key.startsWith("leader:")));
	}

	/**
	 * Draw: the line grows from source to target and the arrowhead rides its tip
	 * the whole way, so direction reads from the first frame (DIAGRAMS.md,
	 * "Arrows mean direction"; the same motion ed-diagram uses).
	 */
	ride(line, head) {
		const rest = head.getAttribute("transform");
		const token = getComputedStyle(this.lab).getPropertyValue("--ed-theme-animation-viz-draw").trim();
		const duration = (parseFloat(token) * (token.endsWith("ms") ? 1 : 1000)) || 600;
		const length = line.getTotalLength();
		const lead = 12; // the line stops short of the target by the arrowhead's length
		const start = performance.now();
		line.style.strokeDasharray = "1";
		line.style.strokeDashoffset = "1";
		const frame = now => {
			if (!line.isConnected) return;
			const t = Math.min(1, (now - start) / duration);
			const eased = 1 - (1 - t) ** 3;
			line.style.strokeDashoffset = String(1 - eased);
			if (t < 1) {
				const at = line.getPointAtLength(length * eased);
				const ahead = line.getPointAtLength(Math.min(length, length * eased + 1));
				const back = line.getPointAtLength(Math.max(0, length * eased - 1));
				const [dx, dy] = eased < 1 && length * eased + 1 <= length ? [ahead.x - at.x, ahead.y - at.y] : [at.x - back.x, at.y - back.y];
				const n = Math.hypot(dx, dy) || 1;
				const angle = Math.atan2(dy, dx) * 180 / Math.PI;
				head.setAttribute("transform", `translate(${at.x + dx / n * lead} ${at.y + dy / n * lead}) rotate(${angle})`);
				requestAnimationFrame(frame);
			} else {
				head.setAttribute("transform", rest);
				line.style.removeProperty("stroke-dasharray");
				line.style.removeProperty("stroke-dashoffset");
			}
		};
		requestAnimationFrame(frame);
	}

	camera(live, boxes, listTop, listH, animate) {
		const beat = beatsFor(this.rung, this.items)[this.beat];
		const vw = this.scroll.clientWidth, vh = this.scroll.clientHeight;
		const y1 = 0;
		const y2 = listTop + listH + 24;
		const span = cards => {
			let a = Infinity, b = -Infinity;
			for (const card of cards) { const box = boxes.get(card.key); a = Math.min(a, box.x); b = Math.max(b, box.x + box.w); }
			return [a, b];
		};
		const fit = (x1, x2) => {
			const w = x2 - x1 + PAD * 2, h = y2 - y1 + PAD;
			const scale = Math.min(1.15, vw / w, vh / h);
			return `translate(${vw / 2 - ((x1 + x2) / 2) * scale}px, ${vh / 2 - ((y1 + y2) / 2) * scale}px) scale(${scale})`;
		};
		const around = key => {
			const i = live.findIndex(c => c.key === key);
			return live.slice(Math.max(0, i - 1), i + 2);
		};
		let subject;
		if (beat.kind === "add") subject = around(beat.key);
		else if (beat.kind === "change") subject = beat.keys.flatMap(around);
		else subject = live;
		let [x1, x2] = span(subject);
		if (!Number.isFinite(x1)) { x1 = 0; x2 = Math.max(vw, 1); }
		const end = fit(x1, x2);
		this.tour?.cancel();
		this.tour = null;
		this.world.style.transform = end;
		// See it run: one smooth pull back from the last close-up to the whole picture.
		this.tourMs = 0;
	}
}
