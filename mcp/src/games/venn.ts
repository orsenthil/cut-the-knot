/*
 * run_game_logic actions and saved-position reader for Venn.
 *
 * The core lives in venn/ and is copied into src/generated/cores/ at build
 * time. The page saves the core's whole state ({ width, height, count,
 * operation, modes, circles }) with Track.state, so position() rebuilds it
 * with VennCore.start and reports the summary, the circles and the
 * inside/outside patterns they realise. See _shared.ts for the module shape
 * and docs/contracts.md section 4.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type CircleState = { centre: Point; rim: Point };
type VennState = {
  width: number;
  height: number;
  count: number;
  operation: string;
  modes: Record<string, string>;
  circles: CircleState[];
};
type CoreApi = {
  WIDTH: number;
  HEIGHT: number;
  COLOURS: string[];
  LABELS: Record<string, string>;
  MODES: string[];
  OPERATIONS: string[];
  start: (options?: {
    count?: number;
    operation?: string;
    modes?: Record<string, string>;
    circles?: CircleState[];
  }) => VennState;
  presentColours: (s: VennState) => string[];
  contours: (s: VennState) => string[];
  enabledFor: (count: number) => Record<string, boolean>;
  inBoard: (s: VennState, p: Point) => boolean;
  membership: (s: VennState, p: Point) => boolean[];
  layersAt: (s: VennState, p: Point) => string[];
  radiusOf: (c: CircleState) => number;
  summary: (s: VennState) => string;
  result: (s: VennState) => unknown;
};

const core = (): CoreApi => {
  const entry = (
    cores as unknown as Record<string, { VennCore?: CoreApi } | undefined>
  )["venn"];
  if (!entry?.VennCore) {
    throw new Error('VennCore is not available: add "venn/venn-core.js" to CORE_GLOBALS and rebuild the generated cores');
  }
  return entry.VennCore;
};

/** A point as {x, y} or [x, y], with finite coordinates. */
function readPoint(v: unknown, label: string): Point {
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
    const [x, y] = v.map(Number);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`"${label}" must have finite numeric x and y`);
    }
    return { x, y };
  }
  if (v !== undefined && v !== null && typeof v === "object") {
    const o = v as Json;
    const x = Number(o.x);
    const y = Number(o.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      throw new Error(`"${label}" must have finite numeric x and y`);
    }
    return { x, y };
  }
  throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
}

function readCount(raw: unknown, fallback?: number): number {
  if (raw === undefined) {
    if (fallback !== undefined) return fallback;
    throw new Error('missing required argument "count"');
  }
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 3) {
    throw new Error(`"count" must be 1, 2 or 3, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** The page offers only AND and OR (the core's third value paints nothing). */
function readOperation(raw: unknown): string {
  if (raw === undefined) return "or";
  const op = String(raw);
  if (op !== "and" && op !== "or") {
    throw new Error(`"operation" must be "and" or "or", got ${JSON.stringify(raw)}`);
  }
  return op;
}

/** Partial modes are allowed; absent colours stay neutral ("irr"). */
function readModes(raw: unknown, count: number): Record<string, string> {
  const C = core();
  const modes: Record<string, string> = { red: "irr", green: "irr", blue: "irr" };
  if (raw === undefined) return modes;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error('"modes" must be an object like { "red": "on", "green": "off" }');
  }
  for (const [colour, value] of Object.entries(raw as Json)) {
    const idx = C.COLOURS.indexOf(colour);
    if (idx < 0) throw new Error(`"modes" has unknown colour "${colour}"; use red, green or blue`);
    if (typeof value !== "string" || !C.MODES.includes(value)) {
      throw new Error(`"modes.${colour}" must be "on", "off" or "irr", got ${JSON.stringify(value)}`);
    }
    if (idx >= count && value !== "irr") {
      throw new Error(`"modes.${colour}" needs at least ${idx + 1} circles, but count is ${count}`);
    }
    modes[colour] = value;
  }
  return modes;
}

function readCircles(raw: unknown, count: number): CircleState[] | undefined {
  if (raw === undefined) return undefined;
  if (!Array.isArray(raw)) {
    throw new Error(
      `"circles" must be an array of exactly ${count} circle(s), each { "centre": { "x": ..., "y": ... }, "rim": { "x": ..., "y": ... } }`,
    );
  }
  if (raw.length !== count) {
    throw new Error(`"circles" must have exactly ${count} circle(s) for count ${count}, got ${raw.length}`);
  }
  return raw.map((c, i) => {
    if (typeof c !== "object" || c === null || Array.isArray(c)) {
      throw new Error(`"circles[${i}]" must be { "centre": { "x": ..., "y": ... }, "rim": { "x": ..., "y": ... } }`);
    }
    const o = c as Json;
    return {
      centre: readPoint(o.centre, `circles[${i}].centre`),
      rim: readPoint(o.rim, `circles[${i}].rim`),
    };
  });
}

/**
 * Validate a setup (from action args or a saved position) and rebuild it
 * with the real core. VennCore.start defaults anything invalid, so the
 * checks above run first and malformed input gets a clear error.
 */
function buildState(source: Json): VennState {
  const C = core();
  const count = readCount(source.count, 1);
  const operation = readOperation(source.operation);
  const modes = readModes(source.modes, count);
  const circles = readCircles(source.circles, count);
  const s = C.start({ count, operation, modes, circles });
  if (s.count !== count || s.circles.length !== count) {
    throw new Error(`could not build a Venn setup with ${count} circle(s)`);
  }
  return s;
}

function describeCircles(C: CoreApi, s: VennState) {
  const present = C.presentColours(s);
  return s.circles.map((c, i) => ({
    colour: present[i],
    label: C.LABELS[present[i]] ?? present[i],
    centre: { ...c.centre },
    rim: { ...c.rim },
    radius: C.radiusOf(c),
  }));
}

function describeState(C: CoreApi, s: VennState) {
  return {
    width: s.width,
    height: s.height,
    count: s.count,
    operation: s.operation,
    modes: { ...s.modes },
    presentColours: C.presentColours(s),
    contours: C.contours(s),
    enabled: C.enabledFor(s.count),
    circles: describeCircles(C, s),
    summary: C.summary(s),
    result: C.result(s),
  };
}

const patternLabel = (pattern: boolean[], present: string[]): string =>
  pattern.map((inside, i) => `${inside ? "inside" : "outside"} ${present[i]}`).join(", ");

function allPatterns(count: number): boolean[][] {
  if (count === 0) return [[]];
  const rest = allPatterns(count - 1);
  return [...rest.map((p) => [...p, false]), ...rest.map((p) => [...p, true])];
}

/**
 * The inside/outside patterns realised somewhere on the board, sampled with
 * the core's membership() on a 2-unit grid. A region thinner than the grid
 * step could be missed, so this is a sample, not a geometric proof.
 */
function patternInfo(C: CoreApi, s: VennState) {
  const present = C.presentColours(s);
  const gridStep = 2;
  const found = new Map<string, { pattern: boolean[]; label: string; examplePoint: Point }>();
  for (let x = 0; x <= s.width; x += gridStep) {
    for (let y = 0; y <= s.height; y += gridStep) {
      const pattern = C.membership(s, { x, y });
      const key = pattern.join(",");
      if (!found.has(key)) {
        found.set(key, { pattern, label: patternLabel(pattern, present), examplePoint: { x, y } });
      }
    }
  }
  const all = allPatterns(s.count);
  const realised = all
    .filter((p) => found.has(p.join(",")))
    .map((p) => found.get(p.join(",")) as { pattern: boolean[]; label: string; examplePoint: Point });
  const missing = all
    .filter((p) => !found.has(p.join(",")))
    .map((p) => ({ pattern: p, label: patternLabel(p, present) }));
  return {
    gridStep,
    maximum: all.length,
    realisedCount: realised.length,
    realised,
    missing,
    allRealised: missing.length === 0,
    note:
      `Sampled with the core's membership() on a ${gridStep}-unit grid over the ` +
      `${s.width}x${s.height} board; a region thinner than that could be missed.`,
  };
}

export function actions(): GameActions {
  return {
    paint_at: {
      describe:
        "Report, for one board point (x, y) in the 400x300 page coordinates, whether it is inside each present circle and which colour layers the real VennCore paints there. With AND a point is painted in every non-neutral colour only where every On/Off choice holds at once; with OR each On/Off circle paints its own side independently.",
      args: '{ "count": 2, "operation": "and", "modes": { "red": "on", "green": "on" }, "x": 110, "y": 150 }',
      run: (args) => {
        const C = core();
        const s = buildState(args);
        const point = { x: num(args, "x"), y: num(args, "y") };
        const present = C.presentColours(s);
        const inside = C.membership(s, point);
        const membership = Object.fromEntries(present.map((colour, i) => [colour, inside[i]]));
        const paintedWith = C.layersAt(s, point);
        const inBoard = C.inBoard(s, point);

        let note: string;
        if (!inBoard) {
          note = `(${point.x}, ${point.y}) is off the ${s.width}x${s.height} board, so the core paints nothing there.`;
        } else if (s.count === 1) {
          note =
            paintedWith.length
              ? `With one circle the AND/OR choice makes no difference: this point is ${inside[0] ? "inside" : "outside"} the red circle, which is ${s.modes.red === "on" ? "On" : "Off"}, so it is painted red.`
              : `With one circle the AND/OR choice makes no difference: this point gets no paint (red is ${s.modes.red === "irr" ? "neutral, so only its outline is drawn" : s.modes.red === "on" ? "On but the point is outside" : "Off but the point is inside"}).`;
        } else if (s.operation === "and") {
          const holds = present.every((colour, i) => {
            const mode = s.modes[colour];
            return mode === "irr" || (mode === "on" ? inside[i] : !inside[i]);
          });
          note = !holds
            ? "AND: this point fails at least one On/Off choice, so it stays bare even if it is inside an On circle; neutral circles set no condition."
            : paintedWith.length
              ? "AND: this point satisfies every On/Off choice at once, so it is painted in every non-neutral colour; neutral circles set no condition."
              : "AND: every choice holds here, but all present circles are neutral, so nothing paints itself.";
        } else {
          note = paintedWith.length
            ? `OR: each On/Off circle paints its own side independently, and here that gives ${paintedWith.join(" then ")}.`
            : "OR: no On/Off choice is satisfied here (and neutral circles paint nothing themselves), so the point is bare.";
        }

        return {
          ...describeState(C, s),
          point,
          inBoard,
          membership,
          paintedWith,
          note,
        };
      },
    },

    realised_patterns: {
      describe:
        "Sample the 400x300 board on a 2-unit grid and list the inside/outside membership patterns the present circles actually realise, against the at most 2^count patterns possible. Moving circles can create or destroy patterns: disjoint circles have no inside-both region, and nested circles lose some patterns, even though every contour is still drawn.",
      args: '{ "count": 3, "operation": "and", "modes": { "red": "on", "green": "off" } }',
      run: (args) => {
        const C = core();
        const s = buildState(args);
        const patterns = patternInfo(C, s);
        return {
          ...describeState(C, s),
          patterns,
          maximumPatterns: patterns.maximum,
          realisedCount: patterns.realisedCount,
          allPatternsRealised: patterns.allRealised,
          missingPatterns: patterns.missing.map((p) => p.label),
          note: patterns.allRealised
            ? `All ${patterns.maximum} patterns occur somewhere on the board for this layout, so the circles make ${patterns.maximum} regions at most and every one of them is present.`
            : `${patterns.realisedCount} of at most ${patterns.maximum} patterns occur on the sampled board. Missing: ${patterns.missing.map((p) => p.label).join("; ")}. Moving the circles apart or nesting one inside another can destroy a pattern even though the outlines are still drawn.`,
        };
      },
    },
  };
}

/** The position the page saved with Track.state, rebuilt with the real core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Venn state version ${stateVersion}`);
  const C = core();
  if (state.width !== undefined) {
    const width = num(state, "width");
    if (width !== C.WIDTH) throw new Error(`saved Venn position has width ${width}, but the core board is ${C.WIDTH}x${C.HEIGHT}`);
  }
  if (state.height !== undefined) {
    const height = num(state, "height");
    if (height !== C.HEIGHT) throw new Error(`saved Venn position has height ${height}, but the core board is ${C.WIDTH}x${C.HEIGHT}`);
  }
  if (state.count === undefined) throw new Error('saved Venn position has no "count"');
  if (state.circles === undefined) throw new Error('saved Venn position has no "circles"');

  const s = buildState(state);
  const patterns = patternInfo(C, s);
  const operationNote =
    s.count < 2
      ? "With one circle the operation choice makes no difference."
      : s.operation === "and"
        ? "AND paints only where every On/Off choice holds at once; neutral circles set no condition and paint nothing themselves."
        : "OR paints each On/Off circle's own side in its own colour; neutral circles paint nothing themselves.";

  return {
    stateVersion,
    ...describeState(C, s),
    patterns,
    note:
      `${C.summary(s)} On a ${patterns.gridStep}-unit grid the circles realise ` +
      `${patterns.realisedCount} of at most ${patterns.maximum} inside/outside patterns. ${operationNote}`,
  };
}
