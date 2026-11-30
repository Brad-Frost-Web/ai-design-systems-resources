import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { beatsFor, onStage, stepFrom, clampBeat, spread } from "../js/recipes/rails-present-beats.mjs";

const require = createRequire(import.meta.url);
const present = require("../_data/railsPresent.js");
const lab = require("../_data/railsLab.js");

// The pipeline as the lab renders it, in order (demos/keep-ai-on-the-rails.njk).
const items = [
	{ key: "entry", in: 0 }, { key: "specification", in: 5 },
	{ key: "s1", in: 2 }, { key: "s2", in: 1 }, { key: "s3", in: 2 }, { key: "generate", in: 0, out: 3 },
	{ key: "s4", in: 3 }, { key: "s5", in: 4 }, { key: "s6", in: 4 }, { key: "output-preview", in: 0 },
	{ key: "s7", in: 0 }, { key: "s8", in: 5 }, { key: "s9", in: 5 }, { key: "output-final", in: 5 }, { key: "feedback", in: 6 },
];

test("every level opens with an intro and ends with the whole process running", () => {
	for (let rung = 0; rung <= 6; rung++) {
		const beats = beatsFor(rung, items);
		assert.equal(beats[0].kind, "intro");
		assert.equal(beats.at(-1).kind, "run");
	}
});

test("level 1 builds the prompted loop one card at a time", () => {
	assert.deepEqual(beatsFor(0, items).filter(b => b.kind === "add").map(b => b.key), ["generate", "output-preview", "s7"]);
	// The prompt card is in place from the first beat, so the stage never opens blank.
	assert.deepEqual(onStage(0, 0, items), ["entry"]);
	assert.deepEqual(onStage(0, 1, items), ["entry", "generate"]);
});

test("a later level keeps earlier cards on stage and points at the cards whose words change", () => {
	assert.deepEqual(onStage(1, 0, items), ["entry", "generate", "output-preview", "s7"]);
	assert.deepEqual(beatsFor(1, items).find(b => b.kind === "change").keys, ["generate", "output-preview", "s7"]);
	// Compose replaces Generate at level 4.
	assert.ok(!onStage(3, 9, items).includes("generate"));
	assert.ok(onStage(3, 9, items).includes("s4"));
});

test("every card the lab shows at level 7 is on stage by the run beat", () => {
	const all = onStage(6, 99, items);
	assert.deepEqual(all, items.filter(i => i.out === undefined).map(i => i.key));
});

test("stepping crosses levels in both directions and stops at the ends", () => {
	const last = beatsFor(0, items).length - 1;
	assert.deepEqual(stepFrom(0, last, 1, items, 6), { rung: 1, beat: 0 });
	assert.deepEqual(stepFrom(1, 0, -1, items, 6), { rung: 0, beat: last });
	assert.equal(stepFrom(0, 0, -1, items, 6), null);
	assert.equal(stepFrom(6, beatsFor(6, items).length - 1, 1, items, 6), null);
	assert.equal(clampBeat("x", 4), 0);
	assert.equal(clampBeat(9, 4), 3);
});

test("spread keeps nodes apart and in order", () => {
	const xs = spread([100, 110, 120], 50, 0);
	assert.ok(xs[1] - xs[0] >= 50 && xs[2] - xs[1] >= 50);
});

test("the presentation adds no copy: it names card categories and loops only", () => {
	assert.deepEqual(Object.keys(present).sort(), ["categories", "categoryOf", "levels", "loops", "wires"]);
	// Every connector joins a real eddie-brain file to real Eddie packages.
	const files = new Set(lab.files.map(f => f.id)), packages = new Set(lab.packages.map(p => p.id));
	for (const [file, pkgs] of Object.entries(present.wires)) {
		assert.ok(files.has(file), file);
		for (const pkg of pkgs) assert.ok(packages.has(pkg), pkg);
	}
	// Colour means category, and every category is named in words for the key.
	for (const c of present.categories) assert.match(c.variant, /^viz-\d+$/);
	assert.ok(present.categories.every(c => c.label.length > 0));
	// The levels are the lab's own words.
	assert.deepEqual(present.levels.map(l => l.title), lab.rungs.map(r => r.title));
});
