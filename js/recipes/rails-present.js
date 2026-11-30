import "@brad-frost-web/eddie-web-components/components/shape/shape.js";
import "@brad-frost-web/eddie-web-components/components/viz-legend/viz-legend.js";
import "@brad-frost-web/eddie-web-components/components/icon/icon.js";
import { beatsFor, onStage, clampBeat, stepFrom, spread } from "./rails-present-beats.mjs";

/**
 * Present mode for the Rails lab (#33, 2026-11-30). The lab's own cards stay
 * exactly as they are; this draws Eddie's diagram language around them:
 * colour = category (with a key in words), every edge one colour and
 * directed, loops as curved edges, leaders from the system pieces to the
 * steps that use them, and motion that means one thing each (draw, appear,
 * step, pulse, travel). A stepped build with Previous/Next; nothing autoplays.
 */
const SVG = "http://www.w3.org/2000/svg";
const ROW = 240; // height of a node row, in stage units
const NODE = 168; // minimum centre-to-centre spacing for nodes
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
			return {
				key, li,
				in: li.dataset.in === undefined ? 0 : Number(li.dataset.in),
				out: li.dataset.out === undefined ? undefined : Number(li.dataset.out),
				loop: !!li.querySelector('.ed-r-rails-lab__connector ed-icon[name="refresh-cw"]'),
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
		this.drawn.clear();
		const spectrum = this.lab.querySelector(".ed-r-rails-lab__spectrum");
		this.lab.style.setProperty("--ed-r-rails-present-top", `${spectrum.offsetHeight}px`);
		this.go(rung, beat);
		this.lab.querySelector("[data-present-next]")?.focus({ focusVisible: false });
		this.resize = new ResizeObserver(() => this.layout(false));
		this.resize.observe(this.scroll);
		this.resize.observe(this.list);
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
		if (document.fullscreenElement) document.exitFullscreen?.();
		const url = new URL(location.href);
		url.searchParams.delete("present"); url.searchParams.delete("beat");
		history.replaceState(null, "", url);
		this.lab.setRung(this.rung);
		this.returnFocus?.focus?.();
	}

	/** The stage: a world the camera moves over, holding node rows, the real list, and the line layer. */
	buildStage() {
		this.world = document.createElement("div");
		this.world.className = "ed-r-rails-present__world";
		this.svg = svgEl("svg", { class: "ed-r-rails-present__lines", "aria-hidden": "true" });
		this.top = document.createElement("div");
		this.top.className = "ed-r-rails-present__row ed-r-rails-present__row--top";
		this.bottom = document.createElement("div");
		this.bottom.className = "ed-r-rails-present__row ed-r-rails-present__row--bottom";
		this.nodeEls = new Map();
		for (const node of this.config.nodes) {
			const wrap = document.createElement("div");
			wrap.className = "ed-r-rails-present__node";
			wrap.dataset.node = node.id;
			const variant = this.config.categories.find(c => c.id === node.category).variant;
			wrap.innerHTML = `<ed-shape shape="circle" size="md" variant="${variant}"><ed-icon name="${node.icon}"></ed-icon></ed-shape>`;
			wrap.firstElementChild.label = node.label;
			(node.row === "top" ? this.top : this.bottom).append(wrap);
			this.nodeEls.set(node.id, wrap);
		}
		this.world.append(this.top, this.list, this.bottom, this.svg);
		this.scroll.append(this.world);
		const legend = this.lab.querySelector("[data-present-legend]");
		legend.items = [
			...this.config.categories.map(c => ({ label: c.label, variant: c.variant, shape: c.shape })),
			{ label: "Flow", line: "real" },
		];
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
		q("[data-present-eyebrow]").textContent = `Level ${this.rung + 1} of ${this.lastRung + 1}`;
		q("[data-present-title]").textContent = level.title;
		q("[data-present-adds]").textContent = level.adds;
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
		// Nodes: present once their level is reached; new on the intro of their level.
		for (const node of this.config.nodes) {
			const el = this.nodeEls.get(node.id);
			let state = node.in <= this.rung ? "on" : "off";
			if (beat.kind === "intro" && node.in === this.rung) state = "new";
			else if (beat.kind === "intro" && node.changes.includes(this.rung)) state = "changed";
			el.dataset.stage = state;
		}
		this.announce(beat, level);
		this.layout(true);
	}

	announce(beat, level) {
		const live = this.lab.querySelector("[data-present-live]");
		const card = key => this.cards.find(c => c.key === key)?.title;
		const nodes = this.config.nodes.filter(n => n.in === this.rung).map(n => n.label);
		const text = {
			intro: `Level ${this.rung + 1}: ${level.title}. ${level.adds}${nodes.length ? ` Adds ${nodes.join(", ")}.` : ""}`,
			add: `Added step: ${card(beat.key)}.`,
			change: `Changed at this level: ${(beat.keys || []).map(card).join(", ")}.`,
			run: `The whole process at level ${this.rung + 1}.`,
		}[beat.kind];
		live.textContent = text;
	}

	/** Measure the laid-out stage, then place nodes, draw lines and move the camera. */
	layout(animate) {
		if (!this.world) return;
		const box = el => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });
		const listTop = ROW;
		this.list.style.marginBlockStart = `${listTop}px`;
		const shown = this.cards.filter(c => !c.li.hidden);
		const boxes = new Map(shown.map(c => [c.key, { ...box(c.li), y: box(c.li).y }]));
		const listH = Math.max(...shown.map(c => boxes.get(c.key).h), 0);
		const listW = this.list.scrollWidth;
		const worldH = listTop + listH + ROW;
		this.world.style.width = `${listW}px`;
		this.world.style.height = `${worldH}px`;
		this.svg.setAttribute("width", listW);
		this.svg.setAttribute("height", worldH);
		this.svg.setAttribute("viewBox", `0 0 ${listW} ${worldH}`);
		const live = this.cards.filter(c => ["on", "new", "changed"].includes(c.li.dataset.stage) && !c.li.hidden);

		// Place each node over (or under) the steps that use it, spread so none overlap.
		// On a step's beat, the pieces it uses gather at that step; the rest step back (ghost).
		const beat = beatsFor(this.rung, this.items)[this.beat];
		const focusKeys = beat.kind === "add" ? [beat.key] : beat.kind === "change" ? beat.keys : [];
		const focus = live.filter(c => focusKeys.includes(c.key));
		const usedBy = (node, cards) => cards.filter(c => c.uses.some(u => node.pieces.includes(u)));
		for (const row of ["top", "bottom"]) {
			const nodes = this.config.nodes.filter(n => n.row === row && n.in <= this.rung);
			const wanted = nodes.map((node, i) => {
				const near = usedBy(node, focus);
				this.nodeEls.get(node.id).toggleAttribute("data-ghost", focus.length > 0 && !near.length);
				const users = near.length ? near : live.filter(c => c.uses.some(u => node.pieces.includes(u)));
				if (!users.length) return listW * (i + 1) / (nodes.length + 1);
				return users.reduce((sum, c) => sum + boxes.get(c.key).x + boxes.get(c.key).w / 2, 0) / users.length;
			});
			const order = wanted.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]);
			const xs = spread(order.map(([x]) => x), NODE, NODE / 2);
			order.forEach(([, i], k) => {
				const node = nodes[i];
				node._x = xs[k];
				node._y = row === "top" ? ROW * 0.35 : listTop + listH + ROW * 0.6;
				const el = this.nodeEls.get(node.id);
				el.style.insetInlineStart = `${node._x}px`;
				el.style.insetBlockStart = `${node._y}px`;
			});
		}
		this.camera(live, boxes, listTop, listH, animate);
		this.draw(live, boxes, listTop, listH, animate);
	}

	draw(live, boxes, listTop, listH, animate) {
		const beat = beatsFor(this.rung, this.items)[this.beat];
		this.svg.replaceChildren();
		const midY = key => boxes.get(key).y + boxes.get(key).h / 2;
		const fresh = new Set();
		const addPath = (key, d, cls, label, labelAt, tip) => {
			const isNew = animate && !this.drawn.has(key) && !reduced();
			const g = svgEl("g", { class: `${cls}${isNew ? " is-drawing" : ""}` });
			g.append(svgEl("path", { d, pathLength: "1" }));
			// The arrowhead: closed, the edge's colour, at the target, pointing the way the line arrives.
			if (tip) {
				const [x, y, angle] = tip;
				g.append(svgEl("path", { d: "M0,0 L-12,-6 L-12,6 Z", transform: `translate(${x} ${y}) rotate(${angle})`, class: "ed-r-rails-present__arrowhead" }));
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
		const flow = [];
		for (let i = 1; i < live.length; i++) {
			const a = boxes.get(live[i - 1].key), b = boxes.get(live[i].key);
			const y = Math.min(midY(live[i - 1].key), midY(live[i].key));
			const d = `M${a.x + a.w},${y} L${b.x - 12},${y}`;
			flow.push(d);
			addPath(`edge:${live[i - 1].key}>${live[i].key}`, d, "ed-r-rails-present__edge", "", null, [b.x, y, 0]);
		}
		// Loops: a curved edge back to the previous step ("revise and check again"),
		// and the feedback loop back to the start of the pipeline.
		for (let i = 1; i < live.length; i++) {
			const card = live[i];
			if (!card.loop) continue;
			const back = card.key === "feedback" ? live.find(c => c.key === "s1") || live[0] : live[i - 1];
			const a = boxes.get(card.key), b = boxes.get(back.key);
			const y = listTop;
			const x1 = a.x + a.w / 2, x2 = b.x + b.w / 2;
			const lift = Math.min(ROW * 0.28, 40 + Math.abs(x1 - x2) * 0.08);
			const d = `M${x1},${y} C${x1},${y - lift} ${x2},${y - lift} ${x2},${y - 12}`;
			const label = card.key === "feedback" ? this.config.loops.feedback : this.config.loops.revise;
			addPath(`loop:${card.key}>${back.key}`, d, "ed-r-rails-present__edge ed-r-rails-present__edge--loop", label, [(x1 + x2) / 2, y - lift * 0.75 - 8], [x2, y, 90]);
		}
		// Leaders: quiet lines from a system node to the steps that use it,
		// only for what this beat is about.
		const focusCards = beat.kind === "add" ? live.filter(c => c.key === beat.key)
			: beat.kind === "change" ? live.filter(c => beat.keys.includes(c.key))
			: beat.kind === "intro" ? live : [];
		const focusNodes = this.config.nodes.filter(n => n.in <= this.rung && (beat.kind !== "intro" || n.in === this.rung));
		for (const node of focusNodes) {
			for (const card of focusCards) {
				if (!card.uses.some(u => node.pieces.includes(u))) continue;
				const b = boxes.get(card.key);
				const cx = b.x + b.w / 2;
				const top = node.row === "top";
				const y1 = top ? node._y + 64 : node._y - 64;
				const y2 = top ? listTop : listTop + listH;
				addPath(`leader:${node.id}>${card.key}:${this.rung}:${this.beat}`, `M${node._x},${y1} L${cx},${y2}`, "ed-r-rails-present__leader", "", null);
			}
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

	camera(live, boxes, listTop, listH, animate) {
		const beat = beatsFor(this.rung, this.items)[this.beat];
		const vw = this.scroll.clientWidth, vh = this.scroll.clientHeight;
		const nodes = this.config.nodes.filter(n => n.in <= this.rung);
		const hasTop = nodes.some(n => n.row === "top"), hasBottom = nodes.some(n => n.row === "bottom");
		const y1 = hasTop ? 0 : listTop - ROW * 0.5;
		const y2 = hasBottom ? listTop + listH + ROW : listTop + listH + 24;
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
		if (beat.kind === "intro" || beat.kind === "run" || !subject.length) nodes.forEach(n => { x1 = Math.min(x1, n._x - 90); x2 = Math.max(x2, n._x + 90); });
		if (!Number.isFinite(x1)) { x1 = 0; x2 = Math.max(vw, 1); }
		const end = fit(x1, x2);
		this.tour?.cancel();
		this.world.style.transform = end;
		// See it run: on a long pipeline the camera rides along with the flow at a
		// readable size, then pulls back to the whole picture. Under five seconds (2.2.2).
		if (beat.kind === "run" && animate && !reduced() && live.length > 4) {
			const windows = [];
			for (let i = 0; i + 3 <= live.length; i += 2) windows.push(fit(...span(live.slice(i, i + 3))));
			windows.push(fit(...span(live.slice(-3))));
			this.tourMs = Math.min(4500, windows.length * 700);
			this.world.style.transition = "none";
			this.tour = this.world.animate([...windows.map(transform => ({ transform })), { transform: end }], { duration: this.tourMs + 900, easing: "ease-in-out" });
			this.tour.finished.then(() => { this.world.style.transition = ""; }, () => { this.world.style.transition = ""; });
		} else {
			this.tourMs = 0;
		}
	}
}
