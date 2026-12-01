/**
 * The Rails presentation (#33, 2026-11-30): the lab's own cards, drawn in
 * Eddie's diagram language (docs/DIAGRAMS.md in eddie-design-system).
 * This file adds no card copy. It names the card categories for the key
 * and the loop labels, reusing the lab's own words.
 */
const lab = require("./railsLab.js");

// Colour means category (viz-1..12), named in words in the key. Only the
// pipeline's cards are coloured; the concepts, Eddie and bfw-process are the
// lab's own sections, shown around the stage with their own headings.
const categories = [
	{ id: "human", label: "Human", variant: "viz-1", shape: "box" },
	{ id: "ai", label: "AI agent", variant: "viz-2", shape: "box" },
	{ id: "check", label: "Automated check", variant: "viz-3", shape: "box" },
	{ id: "result", label: "Resulting UI", variant: "viz-7", shape: "box" },
];

// Which eddie-brain files index which Eddie packages: drawn as directed
// connectors, package → file, in the Eddie section while presenting.
const wires = {
	"brain-components": ["pkg-web-components", "pkg-recipes", "pkg-pages", "pkg-charts"],
	"brain-tokens": ["pkg-design-tokens"],
	"brain-recipes": ["pkg-recipes"],
	"brain-activity": ["pkg-reporter"],
};

// Edge words are verbs; the loop label reuses the lab's own icon title.
const loops = { revise: "Revise and check again", feedback: "Feedback loop" };

const categoryOf = { entry: "human", specification: "human", generate: "ai", "output-preview": "result", "output-final": "result", feedback: "system" };
for (const station of lab.stations) categoryOf[station.id] = station.kind;

module.exports = { categories, wires, loops, categoryOf, levels: lab.rungs.map(rung => ({ title: rung.title, adds: rung.adds })) };
