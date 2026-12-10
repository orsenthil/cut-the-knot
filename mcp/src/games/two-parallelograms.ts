/*
 * run_game_logic actions and saved-position reader for Two Parallelograms.
 *
 * Two parallelograms share the base A-B between a bottom row and a top row:
 * the outer one is A-B-C-D with C = D + B - A, the inner one A-B-E-F with
 * F = E + A - B. A, B, D and E are the draggable points and slide only
 * sideways (Fix(2) in the applet), so the base and the distance between the
 * rows never change and both areas are always |AB| times that distance,
 * however the slants lean. The core also climbs the two staircases drawn
 * across the slanted strips and, for Colorful mode, cuts the strips into
 * matching pieces.
 *
 * The real core is two-parallelograms/two-parallelograms-core.js, copied
 * into src/generated/cores/ at build time; every number below is measured
 * by it (compute(), describe(), areaOf() and dist()). Coordinates are board
 * units of the page's 400 x 300 board, with y down: A and B sit at y = 263
 * and D and E at y = 37. The page saves all six corners A-F plus base,
 * height, both areas, steps1/steps2 and colorful with Track.state. This is
 * an illustration (data-kind="demo"), so there is no win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; D: Pt; E: Pt;
  colorful: boolean; explored: boolean;
};
type Fill = { strip: number; color: number; points: Pt[] };
type Computed = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt;
  L1: Pt; L2: Pt; U1: Pt; U2: Pt; U3: Pt; U4: Pt;
  P1: Pt[]; P2: Pt[]; P3: Pt[]; P4: Pt[];
  fills: Fill[];
  outer: Pt[]; inner: Pt[];
  outerArea: number; innerArea: number;
  base: number; height: number;
  steps: number; truncated: boolean;
};
type Core = {
  WIDTH: number; HEIGHT: number; MARGIN: number;
  start(options?: { colorful?: boolean; explored?: boolean }): State;
  movePoint(s: State, name: string, p: Pt): State;
  setColorful(s: State, on: boolean): State;
  compute(s: State): Computed;
  describe(s: State): string;
  result(s: State): null;
  areaOf(pts: Pt[]): number;
  dist(p: Pt, q: Pt): number;
  finitePt(p: Pt): boolean;
};

const core = (): Core => {
  const map = cores as unknown as Record<string, { TwoParallelogramsCore?: Core } | undefined>;
  const entry = map["two-parallelograms"]?.TwoParallelogramsCore;
  if (!entry) {
    throw new Error("TwoParallelogramsCore is not in the generated cores yet (add it to CORE_GLOBALS and rebuild)");
  }
  return entry;
};

const NO_GAME = "This is a demonstration to explore, not a game with a win or loss.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;
const ptList = (pts: Pt[]): (Pt | null)[] => pts.map((p) => pt(p));
const near = (a: number, b: number): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));
const samePt = (p: Pt, q: Pt): boolean => near(p.x, q.x) && near(p.y, q.y);

/** One finite numeric coordinate: a number (or numeric string), never null/boolean/object. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs a finite numeric x coordinate, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs a finite numeric x coordinate, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/**
 * The x of a draggable point, as given by an action argument or a saved
 * position: a bare x number, a short [x, y] pair, or a page point { x, y }.
 * Only x is used, because the core's movePoint is Fix(2): A and B stay on
 * the bottom row and D and E on the top row. A y, when given, must still be
 * a finite number.
 */
function readX(raw: unknown, label: string): number {
  if (Array.isArray(raw)) {
    if (raw.length < 1 || raw.length > 2) throw new Error(`${label} must be an x number, [x, y] or { x, y }`);
    if (raw.length === 2) coord(raw[1], label);
    return coord(raw[0], label);
  }
  if (raw && typeof raw === "object") {
    const o = raw as Json;
    if ("y" in o && o.y !== undefined) coord(o.y, label);
    return coord(o.x, label);
  }
  return coord(raw, label);
}

function readColorful(raw: unknown): boolean {
  if (raw === undefined || raw === null) return false;
  if (typeof raw !== "boolean") {
    throw new Error(`argument "colorful" must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * Start at the applet's opening picture and slide the points that are given,
 * through the core's own movePoint: only x changes (clamped to the board
 * margin) and the top and bottom rows stay where the page puts them.
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional A, B, D and E points (an x number, [x, y] or { x, y }) and optional "colorful"');
  }
  let s = C.start({ colorful: readColorful(args.colorful) });
  for (const name of ["A", "B", "D", "E"] as const) {
    const v = args[name];
    if (v !== undefined && v !== null) {
      s = C.movePoint(s, name, { x: readX(v, `argument "${name}"`), y: s[name].y });
    }
  }
  return s;
}

type Rung = { from: Pt | null; to: Pt | null; length: number | null; vector: Pt | null };

/** The rungs between one staircase's two chains, measured with the core's dist(). */
function rungs(C: Core, onSlant: Pt[], hits: Pt[]): Rung[] {
  const out: Rung[] = [];
  for (let i = 0; i < onSlant.length; i++) {
    const from = pt(onSlant[i]);
    const to = pt(hits[i]);
    if (from && to && C.finitePt(onSlant[i]) && C.finitePt(hits[i])) {
      out.push({
        from, to,
        length: round(C.dist(onSlant[i], hits[i])),
        vector: { x: round(hits[i].x - onSlant[i].x), y: round(hits[i].y - onSlant[i].y) },
      });
    } else {
      out.push({ from, to, length: null, vector: null });
    }
  }
  return out;
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model. The geometry is all the core's. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const points = {
    A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D), E: pt(g.E), F: pt(g.F),
  };
  const rungList1 = rungs(C, g.P1, g.P2);
  const rungList2 = rungs(C, g.P4, g.P3);
  const checked = [...rungList1, ...rungList2].filter((r) => r.length !== null);
  const coincides = samePt(g.C, g.E) && samePt(g.F, g.D);
  return {
    g,
    points,
    outerParallelogram: [points.A, points.B, points.C, points.D],
    innerParallelogram: [points.A, points.B, points.E, points.F],
    base: round(g.base),
    height: round(g.height),
    baseTimesHeight: round(g.base * g.height),
    outerArea: round(g.outerArea),
    innerArea: round(g.innerArea),
    areasEqual: near(g.outerArea, g.innerArea),
    areaDifference: round(g.outerArea - g.innerArea),
    slants: {
      outerDx: round(g.D.x - g.A.x),
      innerDx: round(g.E.x - g.B.x),
      differenceDx: round((g.D.x - g.A.x) - (g.E.x - g.B.x)),
      parallelogramsCoincide: coincides,
    },
    steps1: g.P1.length,
    steps2: g.P4.length,
    steps: g.steps,
    truncated: g.truncated,
    description: C.describe(s),
    result: C.result(s),
    rungList1,
    rungList2,
    rungsChecked: checked.length,
    allRungsOneBaseWide:
      checked.length === 0 ? null : checked.every((r) => r.length !== null && near(r.length, g.base)),
  };
}

function compareNote(r: Reading): string {
  const s = r.slants;
  return (
    `Both parallelograms stand on the base AB = ${r.base} between rows ${r.height} apart, so the core gives ` +
    `outer A-B-C-D and inner A-B-E-F the same area ${r.outerArea} (= base ${r.base} times height ${r.height}; ` +
    `inner area ${r.innerArea}, difference ${r.areaDifference}). The outer top D sits ${s.outerDx} units right of ` +
    `A and the inner top E sits ${s.innerDx} right of B; ` +
    (s.parallelogramsCoincide
      ? "the leans match, so the two parallelograms coincide (C = E and F = D). "
      : "sliding a top sideways changes its lean but neither the base nor the distance between the rows, so the areas stay equal. ") +
    NO_GAME
  );
}

function staircaseNote(r: Reading): string {
  const g = r.g;
  const together =
    (r.steps1 === 0) === (r.steps2 === 0) && Math.abs(r.steps1 - r.steps2) <= 1;
  return (
    (r.steps === 0
      ? "No staircase step fits here (the slanted sides cross past the top edge, or run parallel), so there is nothing to climb, though the areas still agree. "
      : `The staircases take ${r.steps1} steps on one slanted side and ${r.steps2} on the other, stepping together ` +
        `(neither stands alone and the counts differ by at most one: ${together}); every rung the core draws is ` +
        `${r.rungsChecked} checked rung(s), each one base (${r.base}) wide (allOneBaseWide = ${r.allRungsOneBaseWide}). `) +
    (g.truncated ? "The core stopped a staircase early rather than loop for ever on a step that makes no progress. " : "") +
    `The core's status line: "${r.description}" ` + NO_GAME
  );
}

export function actions(): GameActions {
  return {
    compare_areas: {
      describe:
        "For two parallelograms sharing the base AB on a 400 by 300 board, give A, B, D and E as an x number, [x, y] or { x, y } (omit a point for the opening picture; only x is used and is clamped to the board, because the page slides points sideways along a fixed top or bottom row, and colorful is optional). Runs the real core and reports the derived corners C and F, both parallelograms' vertices, the base, the height between the rows, each area and whether they are equal, plus the two leans (how far each top point sits right of its base end) and whether the two shapes coincide. This is a demonstration with no win or loss.",
      args: '{"A":185,"B":220,"D":340,"E":120}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return {
          board: { width: C.WIDTH, height: C.HEIGHT, margin: C.MARGIN },
          points: r.points,
          outerParallelogram: r.outerParallelogram,
          innerParallelogram: r.innerParallelogram,
          base: r.base,
          height: r.height,
          baseTimesHeight: r.baseTimesHeight,
          outerArea: r.outerArea,
          innerArea: r.innerArea,
          areasEqual: r.areasEqual,
          areaDifference: r.areaDifference,
          slants: r.slants,
          colorful: s.colorful,
          description: r.description,
          result: r.result,
          note: compareNote(r),
        };
      },
    },

    staircases: {
      describe:
        "For the same movable points (arguments as in compare_areas), report the two staircases the core climbs across the slanted strips: the step counts on each side, the ordered base and top ends (L1, L2, U1 to U4), every point of the four chains P1 to P4, and the rungs between paired chain points measured with the core (length and vector, checked against one base width). It also says whether the staircases step together (counts differ by at most one) and whether the core had to stop a climb that made no progress.",
      args: '{"A":185,"B":220,"D":340,"E":120}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const g = r.g;
        return {
          points: r.points,
          base: r.base,
          height: r.height,
          outerArea: r.outerArea,
          innerArea: r.innerArea,
          areasEqual: r.areasEqual,
          steps1: r.steps1,
          steps2: r.steps2,
          steps: r.steps,
          truncated: r.truncated,
          staircasesStepTogether:
            (r.steps1 === 0) === (r.steps2 === 0) && Math.abs(r.steps1 - r.steps2) <= 1,
          orderedEnds: {
            L1: pt(g.L1), L2: pt(g.L2),
            U1: pt(g.U1), U2: pt(g.U2), U3: pt(g.U3), U4: pt(g.U4),
          },
          chains: {
            P1: ptList(g.P1), P2: ptList(g.P2), P3: ptList(g.P3), P4: ptList(g.P4),
          },
          rungs: {
            staircase1: r.rungList1,
            staircase2: r.rungList2,
            checked: r.rungsChecked,
            allOneBaseWide: r.allRungsOneBaseWide,
          },
          description: r.description,
          result: r.result,
          note: staircaseNote(r),
        };
      },
    },

    colorful_pieces: {
      describe:
        "For the same movable points (arguments as in compare_areas; the pieces are always cut and colorful is forced on), report the Colorful fills the core cuts along the two staircases: every piece with its strip, colour counter, points and area measured by the core, the piece counts and total area of each strip, and whether pieces with the same colour in the two strips have equal areas. Matching colours on the two sides are the picture's way of showing the parallelograms can be cut up and reassembled into each other.",
      args: '{"A":180,"B":220,"D":340,"E":120,"colorful":true}',
      run: (args) => {
        const C = core();
        const s = C.setColorful(buildState(C, args), true);
        const r = reading(C, s);
        const g = r.g;
        const pieces = g.fills.map((f) => ({
          strip: f.strip,
          color: f.color,
          points: ptList(f.points),
          area: round(C.areaOf(f.points)),
        }));
        const stripTotal = (strip: number): number =>
          round(g.fills.filter((f) => f.strip === strip).reduce((t, f) => t + C.areaOf(f.points), 0));
        const total1 = stripTotal(1);
        const total2 = stripTotal(2);
        const byColor = new Map<number, { 1?: number; 2?: number }>();
        for (const f of g.fills) {
          const entry = byColor.get(f.color) ?? {};
          entry[f.strip as 1 | 2] = C.areaOf(f.points);
          byColor.set(f.color, entry);
        }
        const matched = [...byColor.values()].filter((e) => e[1] !== undefined && e[2] !== undefined);
        const largestDifference = matched.length
          ? round(Math.max(...matched.map((e) => Math.abs((e[1] as number) - (e[2] as number)))))
          : null;
        return {
          points: r.points,
          base: r.base,
          height: r.height,
          outerArea: r.outerArea,
          innerArea: r.innerArea,
          areasEqual: r.areasEqual,
          colorful: s.colorful,
          pieces,
          pieceCounts: {
            strip1: g.fills.filter((f) => f.strip === 1).length,
            strip2: g.fills.filter((f) => f.strip === 2).length,
            total: g.fills.length,
          },
          stripAreas: {
            strip1: total1,
            strip2: total2,
            equal: near(total1, total2),
            difference: round(total1 - total2),
          },
          matchingColors: {
            matchedColorCount: matched.length,
            largestAbsoluteAreaDifference: largestDifference,
            allMatchingEqual: matched.every((e) => near(e[1] as number, e[2] as number)),
          },
          description: r.description,
          result: r.result,
          note:
            `The core cuts strip 1 (total area ${total1}) and strip 2 (total area ${total2}) along the two ` +
            `staircases; the strips have equal total area and pieces sharing a colour counter match in area ` +
            `(largest difference ${largestDifference}), which is how the picture shows the two parallelograms ` +
            `can be reassembled into each other. ` + NO_GAME,
        };
      },
    },
  };
}

/** A saved number checked against the core's value: null when the page did not save it. */
function numberCheck(raw: unknown, expected: number): boolean | null {
  if (raw === undefined || raw === null) return null;
  if (typeof raw === "boolean" || typeof raw === "object") return false;
  const n = Number(raw);
  return Number.isFinite(n) ? near(n, expected) : false;
}

/** A saved derived point checked against the core's point: null when not saved. */
function pointCheck(raw: unknown, expected: Pt): boolean | null {
  if (raw === undefined || raw === null) return null;
  let x: number;
  let y: number;
  try {
    if (Array.isArray(raw)) {
      if (raw.length !== 2) return false;
      x = coord(raw[0], "saved point");
      y = coord(raw[1], "saved point");
    } else if (raw && typeof raw === "object") {
      const o = raw as Json;
      x = coord(o.x, "saved point");
      y = coord(o.y, "saved point");
    } else {
      return false;
    }
  } catch {
    return false;
  }
  return near(x, expected.x) && near(y, expected.y);
}

/**
 * Echo the saved fields, then rebuild the picture with the core from the
 * four draggable points the page saves and re-measure it: derived corners
 * C and F, both areas, the staircase step counts, and how the saved derived
 * numbers agree with what the core now computes.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Parallelograms state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Parallelograms position must be an object with A, B, D and E points");
  }
  const C = core();
  const colorful = readColorful(state.colorful);
  let s = C.start({ colorful });
  for (const name of ["A", "B", "D", "E"] as const) {
    const v = state[name];
    if (v === undefined || v === null) {
      throw new Error(`saved Two Parallelograms position is missing point "${name}" (the page saves A, B, D and E)`);
    }
    s = C.movePoint(s, name, { x: readX(v, `saved ${name}`), y: s[name].y });
  }
  if (!C.finitePt(s.A) || !C.finitePt(s.B) || !C.finitePt(s.D) || !C.finitePt(s.E)) {
    throw new Error("saved Two Parallelograms position has a point the core cannot read");
  }
  const r = reading(C, s);
  const g = r.g;
  const savedChecks = {
    C: pointCheck(state.C, g.C),
    F: pointCheck(state.F, g.F),
    base: numberCheck(state.base, g.base),
    height: numberCheck(state.height, g.height),
    outerArea: numberCheck(state.outerArea, g.outerArea),
    innerArea: numberCheck(state.innerArea, g.innerArea),
    steps1: numberCheck(state.steps1, g.P1.length),
    steps2: numberCheck(state.steps2, g.P4.length),
  };
  const present = Object.values(savedChecks).filter((v) => v !== null);
  const savedAgreesWithCore = present.length > 0 ? present.every(Boolean) : null;
  return {
    ...state,
    stateVersion,
    A: r.points.A, B: r.points.B, C: r.points.C, D: r.points.D, E: r.points.E, F: r.points.F,
    saved: { A: r.points.A, B: r.points.B, D: r.points.D, E: r.points.E },
    points: r.points,
    outerParallelogram: r.outerParallelogram,
    innerParallelogram: r.innerParallelogram,
    base: r.base,
    height: r.height,
    baseTimesHeight: r.baseTimesHeight,
    outerArea: r.outerArea,
    innerArea: r.innerArea,
    areasEqual: r.areasEqual,
    areaDifference: r.areaDifference,
    slants: r.slants,
    steps1: r.steps1,
    steps2: r.steps2,
    steps: r.steps,
    truncated: r.truncated,
    colorful,
    savedChecks,
    savedAgreesWithCore,
    description: r.description,
    result: r.result,
    note:
      "Track.state saved the six corners plus base, height, both areas, the step counts and colorful; " +
      "the core rebuilds that picture from the four draggable points A, B, D and E (slid sideways only, x clamped to the board) " +
      `and derives C and F itself. It measures base ${r.base} times height ${r.height} = ${r.baseTimesHeight} for both ` +
      `parallelograms (outer ${r.outerArea}, inner ${r.innerArea}), with ${r.steps1} staircase steps on one side and ` +
      `${r.steps2} on the other; the saved derived numbers agree with the core: ${savedAgreesWithCore}. ` +
      compareNote(r),
  };
}
