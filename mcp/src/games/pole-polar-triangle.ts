/*
 * run_game_logic actions and saved-position reader for Pole Polar Triangle.
 *
 * The real core is pole-polar-triangle/pole-polar-triangle-core.js, copied into
 * src/generated/cores/ at build time. A triangle ABC and one point P give the
 * cevian feet A' = AP∩BC, B' = BP∩CA, C' = CP∩AB; crossing the matching sides
 * of ABC and A'B'C' gives A0 = BC∩B'C', B0 = CA∩A'C' and C0 = AB∩A'B'. By
 * Desargues' theorem A0, B0, C0 line up, and their line is the polar of P.
 * Every number below comes from that core: compute() follows the applet's own
 * pixel-scale intersection, while exact(), harmonic() and products() check the
 * claims without the applet's cut-off. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; P: Pt;
  showNames: boolean;
  moves: number;
  explored: boolean;
};
type Compute = {
  Ap: Pt; Bp: Pt; Cp: Pt; A0: Pt; B0: Pt; C0: Pt;
  polar: { a: Pt; b: Pt; nan: boolean };
  points: Array<{ name: string; point: Pt; nan: boolean }>;
};
type Exact = {
  Ap: Pt | null; Bp: Pt | null; Cp: Pt | null;
  A0: Pt | null; B0: Pt | null; C0: Pt | null;
  scale: number;
  collinearity: number;
  concurrence: number;
  join: Pt | null;
};
type Harmonic = { A: number; B: number; C: number } | null;
type Products = { ceva: number; menelaus: number } | null;
type Core = {
  WIDTH: number;
  HEIGHT: number;
  WEIGHTS: { A: number; B: number; C: number };
  HANDLES: string[];
  PARALLEL_EPS: number;
  EXACT_EPS: number;
  EDGE: number;
  start(options?: Json): State;
  compute(s: State): Compute;
  exact(s: State): Exact;
  harmonic(s: State): Harmonic;
  products(s: State): Products;
  move(s: State, m: { type: string; name?: string; point?: Pt }): State | null;
  result(s: State): string | null;
};

const core = (): Core => cores["pole-polar-triangle"].PolePolarTriangleCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const sig = (v: number): number => Number(v.toExponential(3));
const val = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? r6(v) : null;
const residual = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? sig(v) : null;
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/* exact() already divides collinearity and concurrence by the board scale. */
const TOL = 1e-9;

const CONSTRUCTION_NOTE =
  "The applet's Compute() crosses BC with B'C', CA with A'C' and AB with A'B'; Desargues' theorem makes the three crossings A0, B0, C0 collinear, and their line is the polar of P. collinearityError is the core's exact distance from B0 to line A0C0 divided by the board scale, and cevianJoinError is the gap between where AA' meets BB' and where AA' meets CC', also divided by that scale; both are zero when the cevians concur at P. GeoSDoub.Intersect returns NaN for nearly parallel lines, so the page hides those points, while exact() measures without the pixel cut-off.";
const HARMONIC_NOTE =
  "With signed lengths and cross-ratio (UVWX) = (WU/WV)/(XU/XV), the core gives (B,C;A',A0) = (C,A;B',B0) = (A,B;C',C0) = -1: each cevian foot and its crossing are harmonic partners on the same side. The page's printed third ratio reads (CAC'B B) with the subscript zero missing; it must be (CAC'B B0), and the words that follow repeat the same slip. Each error is the signed distance from -1, with holds below tolerance = 1e-9.";
const CEVA_NOTE =
  "Multiplying the three harmonic equalities cancels the feet and leaves (AC'/C'B)(BA'/A'C)(CB'/B'A) = -[(AC0/C0B)(BA0/A0C)(CB0/B0A)]: Ceva's product is 1 because the cevians meet at P, and Menelaus' product is -1 because A0, B0, C0 line up. opposite means the two measured products add to zero, so the two theorems are the same statement seen from two sides of the harmonic relations.";
const DRAG_NOTE =
  "The applet weights P once when it starts and later drags move just the named dot: moving a corner does not carry P along. This action applies the core's own move() to one of A, B, C, P, then re-measures the polar with the same exact intersections; the crossings still line up to the same tolerance after the drag.";
const POSITION_NOTE =
  "Track.state saves the four draggable points, the showNames switch, the move count and the explored flag; the core rebuilds the cevian feet, the three crossings and the polar from those points and re-measures Desargues' collinearity, the harmonic ratios and the Ceva/Menelaus products. ";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean, got ${JSON.stringify(v)}`);
  return v;
}

function countArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0) {
    throw new Error(`argument "${key}" must be a non-negative integer, got ${JSON.stringify(v)}`);
  }
  return n;
}

function handleArg(args: Json, key: string, C: Core, fallback: string): string {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const name = String(v);
  if (!C.HANDLES.includes(name)) {
    throw new Error(`argument "${key}" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(v)}`);
  }
  return name;
}

/** A real core state; omitted handles and switches keep the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of handles, switches and counters");
  const opening = C.start();
  const options: Json = {};
  for (const name of C.HANDLES) options[name] = pointArg(args, name, opening[name as "A" | "B" | "C" | "P"]);
  const s = C.start({
    ...options,
    showNames: boolArg(args, "showNames", opening.showNames),
  });
  // start() begins a fresh picture; restore the saved record's own counters.
  s.moves = countArg(args, "moves", 0);
  s.explored = boolArg(args, "explored", false);
  return s;
}

/** One measured value against its expected target, with a signed error. */
function check(v: number | null | undefined, target: number) {
  return {
    value: val(v),
    expected: target,
    error: residual(v !== null && v !== undefined && Number.isFinite(v) ? v - target : v),
    holds: v !== null && v !== undefined && Number.isFinite(v) && Math.abs(v - target) < TOL,
  };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const e = C.exact(s);
  const h = C.harmonic(s);
  const p = C.products(s);
  const drawn = (name: string) => g.points.find((q) => q.name === name);
  const foot = (name: string, exactPoint: Pt | null) => {
    const q = drawn(name);
    return { drawn: q ? !q.nan : false, shown: pt(q?.point), exact: pt(exactPoint) };
  };
  const crossing = (name: string, exactPoint: Pt | null) => {
    const q = drawn(name);
    return { drawn: q ? !q.nan : false, shown: pt(q?.point), exact: pt(exactPoint) };
  };
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    handles: { A: pt(s.A), B: pt(s.B), C: pt(s.C), P: pt(s.P) },
    feet: {
      "A' = AP∩BC": foot("A'", e.Ap),
      "B' = BP∩CA": foot("B'", e.Bp),
      "C' = CP∩AB": foot("C'", e.Cp),
    },
    crossings: {
      "A0 = BC∩B'C'": crossing("A0", e.A0),
      "B0 = CA∩A'C'": crossing("B0", e.B0),
      "C0 = AB∩A'B'": crossing("C0", e.C0),
    },
    polar: {
      through: ["A0", "B0", "C0"],
      from: pt(g.polar.a),
      to: pt(g.polar.b),
      drawn: !g.polar.nan,
    },
    cevianJoin: pt(e.join),
    residuals: {
      collinearityError: residual(e.collinearity),
      cevianJoinError: residual(e.concurrence),
      scale: val(e.scale),
      tolerance: TOL,
    },
    collinear: Number.isFinite(e.collinearity) && e.collinearity < TOL,
    concurrent: Number.isFinite(e.concurrence) && e.concurrence < TOL,
    harmonic: h ? {
      "A (B,C;A',A0)": check(h.A, -1),
      "B (C,A;B',B0)": check(h.B, -1),
      "C (A,B;C',C0)": check(h.C, -1),
    } : null,
    products: p ? {
      ceva: check(p.ceva, 1),
      menelaus: check(p.menelaus, -1),
      opposite: Number.isFinite(p.ceva + p.menelaus) && Math.abs(p.ceva + p.menelaus) < TOL,
    } : null,
    degenerate: e.Ap === null || e.Bp === null || e.Cp === null,
    result: C.result(s),
  };
}

const holdsAll = (checks: Record<string, ReturnType<typeof check>> | null): boolean =>
  checks !== null && Object.values(checks).every((c) => c.holds);

/** The position saved by the browser fixture: one drag of corner A. */
const SAVED_ARGS =
  '{"A":[104,250],"B":[240,300],"C":[180,200],"P":[182,240],' +
  '"showNames":true,"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    polar_line: {
      describe:
        "With triangle corners A, B, C and the pole P as {x, y} or [x, y] (y downward, in the page's 600 by 500 board; omit any to use the opening picture), the real core builds the cevian feet A' = AP∩BC, B' = BP∩CA, C' = CP∩AB and the crossings A0 = BC∩B'C', B0 = CA∩A'C', C0 = AB∩A'B'. Desargues' theorem says the crossings lie on one line, the polar of P; the action reports the scaled distance of B0 from line A0C0, the scaled gap between two constructions of the cevian join, and the exact and drawn points. Nearly parallel lines give NaN points that the page hides, and a bad point or switch is rejected.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          board: r.board,
          handles: r.handles,
          feet: r.feet,
          crossings: r.crossings,
          polar: r.polar,
          cevianJoin: r.cevianJoin,
          residuals: r.residuals,
          collinear: r.collinear,
          concurrent: r.concurrent,
          holds: r.collinear && r.concurrent,
          degenerate: r.degenerate,
          result: r.result,
          note: CONSTRUCTION_NOTE,
        };
      },
    },

    harmonic_pairs: {
      describe:
        "On the same triangle and pole, check that each cevian foot and its crossing form a harmonic pair: (B,C;A',A0) = (C,A;B',B0) = (A,B;C',C0) = -1 with signed lengths. The three cross-ratios are measured by the real core from independent exact intersections, each with a signed error from -1 and a holds flag. The page's printed third ratio reads (CAC'B B); the subscript zero is missing, so it must be (CAC'B B0).",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          board: r.board,
          handles: r.handles,
          harmonic: r.harmonic,
          holds: holdsAll(r.harmonic),
          tolerance: TOL,
          degenerate: r.degenerate,
          result: r.result,
          note: HARMONIC_NOTE,
        };
      },
    },

    ceva_menelaus: {
      describe:
        "For the same picture, measure the signed Ceva product (AC'/C'B)(BA'/A'C)(CB'/B'A), which is 1 because the cevians meet at P, and the signed Menelaus product (AC0/C0B)(BA0/A0C)(CB0/B0A), which is -1 because the crossings A0, B0, C0 line up. The core's products() gives both, and opposite says they sum to zero, which is what multiplying the three harmonic equalities gives; a degenerate picture is reported instead of inventing values.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const r = reading(C, readState(C, args));
        return {
          board: r.board,
          handles: r.handles,
          products: r.products,
          holds: r.products !== null && holdsAll({ ceva: r.products.ceva, menelaus: r.products.menelaus }),
          equivalent: r.products?.opposite === true,
          tolerance: TOL,
          degenerate: r.degenerate,
          result: r.result,
          note: CEVA_NOTE,
        };
      },
    },

    drag_pole: {
      describe:
        "Move one of the four draggable points (default P) with the real core's move(), from a picture given by A, B, C, P, showNames, moves and explored; pass name and to = [x, y] or {x, y} for the move, where to defaults to the point's current position. The action re-measures the polar before and after with exact intersections, showing that the three crossings stay collinear through the drag; invalid handles, non-finite targets and bad counters are rejected, and points are clamped inside the board.",
      args: '{"A":[104,250],"B":[240,300],"C":[180,200],"P":[182,240],"name":"P","to":[230,270]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const name = handleArg(args, "name", C, "P");
        const to = pointArg(args, "to", s[name as "A" | "B" | "C" | "P"]);
        const moved = C.move(s, { type: "point", name, point: to });
        if (!moved) throw new Error(`the core refused a point move for "${name}"`);
        const before = reading(C, s);
        const after = reading(C, moved);
        return {
          board: before.board,
          move: { name, to: after.handles[name as "A" | "B" | "C" | "P"], moves: moved.moves, explored: moved.explored },
          handlesBefore: before.handles,
          handlesAfter: after.handles,
          polarBefore: before.polar,
          polarAfter: after.polar,
          collinearityErrorBefore: before.residuals.collinearityError,
          collinearityErrorAfter: after.residuals.collinearityError,
          collinearBefore: before.collinear,
          collinearAfter: after.collinear,
          cevianJoinErrorAfter: after.residuals.cevianJoinError,
          holds: before.collinear && after.collinear && after.concurrent,
          resultBefore: before.result,
          resultAfter: after.result,
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pole Polar Triangle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const r = reading(C, s);
  return {
    stateVersion,
    // The fields the page saved: four draggable points, one switch and counters.
    A: r.handles.A, B: r.handles.B, C: r.handles.C, P: r.handles.P,
    showNames: s.showNames,
    moves: s.moves,
    explored: s.explored,
    // The core's reading of the same position.
    reading: {
      ...r,
      note: POSITION_NOTE + CONSTRUCTION_NOTE + " " + HARMONIC_NOTE + " " + CEVA_NOTE,
    },
  };
}
