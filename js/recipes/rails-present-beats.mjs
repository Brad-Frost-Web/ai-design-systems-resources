/**
 * Pure state for the Rails presentation (#33): which beats a level has, and
 * which cards and system nodes are on stage at each beat. No DOM, so it is
 * unit-tested. Every level builds in the same order:
 *
 *   intro  → the level's name, and what you add to the system (new nodes)
 *   add    → one new card per beat, wired into the pipeline
 *   change → the cards whose words change at this level, pointed at
 *   run    → the whole pipeline, with flow travelling through it
 */

/** Cards whose copy changes with the level, so they get a "change" beat. */
export const CHANGING = ["generate", "output-preview", "s7"];

/** Cards already in place when the presentation opens, so level 1 never starts on a blank stage. */
export const PRESET = ["entry"];

export function visibleAt(item, rung) {
	return item.in <= rung && (item.out === undefined || item.out > rung);
}

/**
 * @param {number} rung 0-based level
 * @param {{key: string, in: number, out?: number}[]} items pipeline cards, in order
 */
export function beatsFor(rung, items) {
	const visible = items.filter(item => visibleAt(item, rung));
	const added = visible.filter(item => item.in === rung && !PRESET.includes(item.key)).map(item => item.key);
	const changed = rung === 0 ? [] : visible.filter(item => item.in < rung && CHANGING.includes(item.key)).map(item => item.key);
	return [
		{ kind: "intro" },
		...added.map(key => ({ kind: "add", key })),
		...(changed.length ? [{ kind: "change", keys: changed }] : []),
		{ kind: "run" },
	];
}

/** The keys of the cards on stage at a beat: earlier levels' cards, plus this level's added so far. */
export function onStage(rung, beat, items) {
	const beats = beatsFor(rung, items);
	const upTo = beats.slice(0, clampBeat(beat, beats.length) + 1);
	const added = new Set(upTo.filter(b => b.kind === "add").map(b => b.key));
	return items.filter(item => visibleAt(item, rung) && (item.in < rung || added.has(item.key) || PRESET.includes(item.key))).map(item => item.key);
}

export function clampBeat(beat, count) {
	const n = Math.trunc(Number(beat));
	return Number.isFinite(n) ? Math.min(Math.max(n, 0), count - 1) : 0;
}

/** Next/previous position, crossing level boundaries. Returns null at either end. */
export function stepFrom(rung, beat, delta, items, lastRung) {
	const count = beatsFor(rung, items).length;
	const next = beat + delta;
	if (next >= 0 && next < count) return { rung, beat: next };
	if (delta > 0 && rung < lastRung) return { rung: rung + 1, beat: 0 };
	if (delta < 0 && rung > 0) return { rung: rung - 1, beat: beatsFor(rung - 1, items).length - 1 };
	return null;
}

/** Spread node centres apart so no two sit closer than `gap`, keeping their order. */
export function spread(xs, gap, min = -Infinity) {
	const out = [];
	xs.forEach((x, i) => { out.push(Math.max(x, i ? out[i - 1] + gap : min)); });
	// Pull the run back left if it overshot, so the group stays centred on its targets.
	const shift = (out.reduce((a, b) => a + b, 0) - xs.reduce((a, b) => a + b, 0)) / (xs.length || 1);
	return out.map(x => Math.max(min, x - Math.max(0, shift)));
}
