# Phase 5 — Test & Verify (the HARD gate)

> **Goal:** Prove the build is ready to ship. This is the one phase with enforced gates.

## Inputs

- Working code from Phase 4
- `FEATURE-SPEC.md` (approved), or the issue for work below the §4.3 threshold — used to verify each user flow
- The `verify-phase ship` script

## Activities

1. **Run unit tests, then read the output for what ran.** All green — and "green" means you can name which suites or projects reported and how many tests, not just that the command exited 0 (AGENTS.md §2.13a). A configured suite that didn't run is a finding to surface and file, not a detail to omit. If you ran the suite locally to predict CI, run what CI runs (read the workflow, not the job name) or say which part you couldn't cover.
2. **Run `eddie_validate_file` on every changed Eddie-touching file** in the PR. Zero violations is the target. Any remaining violation either gets fixed or is documented as an accepted deviation in `FEATURE-SPEC.md` (or the PR body, when there is no feature spec) with an issue link explaining why. `eddie-brain` is part of the ship gate, not just Phase 4.
3. **Run the automated a11y audit.** axe, Lighthouse accessibility, or equivalent. Zero violations is the target; every flagged issue gets resolved or explicitly waived with rationale.
3. **Cross-browser spot-check.** Chrome and Firefox at minimum. Safari if time allows. Report any discrepancies.
4. **Mobile / responsive check.** Verify the build works across representative breakpoints. BFW is a web-standards environment, not desktop-only.
5. **Verify each user flow from `FEATURE-SPEC.md` manually.** Walk through each flow described in the spec and confirm it works as described.
6. **Performance spot-check.** Lighthouse score. No obvious regressions from prior ship. If this is a first ship, establish the baseline.
7. **Edge cases.** Empty states, error states, loading states, no-JS fallback. All handled.
8. **Design-quality review.** Compliance and quality are different axes — a page can pass every automated check and still look flat or off-brand. Screenshot the key views (the same flows verified in step 5) and run a design review against explicit criteria: does the visual hierarchy guide the eye, does the theme's energy match the content's tone (per the Phase 1/Phase 3 theme-fit decision), is the spacing rhythm intentional, does it look like a designed page rather than a stack of defaults? The reviewer can be a human or an AI vision pass, but the result is recorded like every other gate check: pass, or findings filed and resolved/waived with rationale.

## The hard gate

Run:

```bash
npm run bfw:ship
```

This script (added by `bfw-process init`) runs `bfw-process verify-phase ship` via the version of `@brad-frost-web/bfw-process` pinned in `devDependencies`, so CI, collaborators, and local runs all resolve to the same pinned version. It executes the checklist in `checklists/phase-5-ship-readiness.md` programmatically (by calling `npm run bfw:verify:*` scripts defined in the consumer's `package.json`). On any failure, it exits non-zero. **No shipping until this passes.**

## Owner bypass

A config-listed owner (someone in `owners[]` in `.bfw-process/config.json`) can bypass the gate in emergencies:

```bash
BFW_OWNER_OVERRIDE=1 npm run bfw:ship
```

This requires:

1. `BFW_OWNER_OVERRIDE=1` in the environment
2. The current git `user.email` matches an entry in `owners[].email`

The bypass is logged to `.bfw-process/overrides.log` with timestamp, user, and which checks were skipped.

**Agents must not run `BFW_OWNER_OVERRIDE=1` unilaterally.** Only run it if an owner has explicitly instructed you to. This is non-delegable authority.

Non-owners have no bypass. They fix the failing checks.

## Checklist

See `checklists/phase-5-ship-readiness.md`.

## Output

- Test summary naming what actually executed — which suites or projects ran, how many tests, and any configured suite that did not run (§2.13a). Pass/fail per check, not a bare "all green"
- `verify-phase ship` exit 0, or a logged owner bypass

## Quick mode note

In Quick mode, Phase 5 is **skipped**. If the project is promoted to Full mode later, Phase 5 runs in full force.
