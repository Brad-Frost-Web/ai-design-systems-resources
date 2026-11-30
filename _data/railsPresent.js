/**
 * The Rails presentation (#33, 2026-11-30): the lab's own cards, drawn in
 * Eddie's diagram language (docs/DIAGRAMS.md in eddie-design-system).
 * This file adds no card copy. It names the categories for the key, and
 * lists the system pieces each level adds as diagram nodes, reusing the
 * lab's own labels.
 */
const lab = require("./railsLab.js");
const strip = html => String(html).replace(/<[^>]+>/g, "").trim();

// Colour means category (viz-1..12), named in words in the key.
const categories = [
	{ id: "human", label: "Human", variant: "viz-1", shape: "box" },
	{ id: "ai", label: "AI agent", variant: "viz-2", shape: "box" },
	{ id: "check", label: "Automated check", variant: "viz-3", shape: "box" },
	{ id: "result", label: "Resulting UI", variant: "viz-7", shape: "box" },
	{ id: "technique", label: "AI dev technique", variant: "viz-5", shape: "circle" },
	{ id: "system", label: "Design system & process", variant: "viz-6", shape: "circle" },
];

// Circles are things: the techniques above the pipeline, the system below it.
// `pieces` are the lab's data-piece ids each node stands for, matched against
// a card's data-uses to draw its leaders.
const nodes = [
	...lab.concepts.map(concept => ({
		id: concept.id, row: "top", category: "technique", icon: concept.icon,
		label: strip(concept.presentationLabel || concept.label), in: concept.rungIn, pieces: [concept.id],
	})),
	{ id: "brain", row: "bottom", category: "system", icon: "command", label: strip(lab.eddie.brainTitle),
		in: 2, pieces: ["pkg-brain", ...lab.files.map(file => file.id)] },
	{ id: "packages", row: "bottom", category: "system", icon: "grid", label: strip(lab.eddie.packagesTitle),
		in: 2, pieces: lab.packages.map(pkg => pkg.id).filter(id => id !== "pkg-brain") },
	{ id: "process", row: "bottom", category: "system", icon: "book-open", label: strip(lab.process.label),
		in: 5, pieces: ["cfg-process"] },
];
// A node "changes" at a level when one of its pieces arrives then (pulse, not appear).
const pieceLevels = Object.fromEntries([
	...lab.packages.map(pkg => [pkg.id, pkg.rungIn]),
	...lab.files.map(file => [file.id, file.rungIn]),
]);
for (const node of nodes) {
	node.changes = [...new Set(node.pieces.map(id => pieceLevels[id]).filter(level => level !== undefined && level > node.in))];
}

// Edge words are verbs; the loop label reuses the lab's own icon title.
const loops = { revise: "Revise and check again", feedback: "Feedback loop" };

const categoryOf = { entry: "human", specification: "human", generate: "ai", "output-preview": "result", "output-final": "result", feedback: "system" };
for (const station of lab.stations) categoryOf[station.id] = station.kind;

module.exports = { categories, nodes, loops, categoryOf, levels: lab.rungs.map(rung => ({ title: rung.title, adds: rung.adds })) };
