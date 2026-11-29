/*
 * run_game_logic actions and saved-position reader for Pythagorean Segment Division.
 *
 * The real core is pythagorean-segment-division/pythagorean-segment-division-core.js,
 * copied into src/generated/cores/ at build time. Put C on line AB with
 * AC = N·AB; the circle A(B) and the circle on AC as diameter meet at E and D,
 * and both project to P on AB. Because angle AEC is right (Thales) and APE is
 * right at P, triangles AEC and APE are similar, so
 *
 *     AP / AE = AE / AC = EP / EC = 1/N,   and AP = AE² / AC = AB / N.
 *
 * Two faithful exceptions are measured here too: when the two circle centres
 * are within one pixel (N·AB/2 ≤ 1) the applet's intersection routine returns
 * the first centre twice, so E = D = P = A and AP = 0; and dragging A past B
 * keeps C to the right of A, so AP = AB/N still holds but B is no longer a
 * step along AC. Every number below comes from that core. See _shared.ts.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Geometry = {
  A: Pt; B: Pt; C: Pt; O: Pt; E: Pt | null; D: Pt | null; P: Pt | null;
  n: number; radius: number; AB: number; AC: number; AE: number; EC: number;
  EP: number; AP: number; dots: Pt[]; circleAB: Circle; circleAC: Circle;
  finiteGeometry: boolean;
};
type Facts = {
  n: number; AB: number; AC: number; AE: number; AP: number; EP: number; EC: number;
  step: number; ratioAP_AE: number; ratioAE_AC: number; ratioEP_EC: number;
  rightAEC: number; rightAPE: number; commonProjection: boolean;
  marks: Pt[]; pieces: number[]; lastDotIsC: boolean; midpointForTwo: number;
};
type State = {
  A: Pt; B: Pt; n: number; names: boolean; hint: boolean; moves: number;
  explored: boolean;
};
type Move = { type: string; name?: string; point?: Pt; value?: number | boolean };
type Core = {
  WIDTH: number; HEIGHT: number; MIN_N: number; MAX_N: number; DEFAULT_N: number;
  STEP: number; EDGE: number; START: { A: Pt; B: Pt };
  start(options?: Json): State;
  legalMoves(): Move[];
  move(state: State, m: Move): State | null;
  result(state: State): string | null;
  compute(state: State): Geometry | null;
  facts(state: State): Facts | null;
  dist(p: Pt, q: Pt): number;
};

const core = () => cores["pythagorean-segment-division"].PythagoreanSegmentDivisionCore as unknown as Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
/** Keep full precision inside the core; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const val = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? r6(v) : null);

/** Accept the page's { x, y }, a tutor's [x, y], or the opening point. */
function readPoint(v: unknown, label: string, fallback: Pt): Pt {
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`"${label}" needs finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function readN(args: Json, fallback: number, C: Core): number {
  const n = num(args, "n", fallback);
  if (!Number.isInteger(n) || n < C.MIN_N || n > C.MAX_N) {
    throw new Error(`"n" must be a whole number from ${C.MIN_N} to ${C.MAX_N}, got ${JSON.stringify(args.n)}`);
  }
  return n;
}

/** A real core state (A and B are levelled by start) and what the core draws. */
function build(args: Json, forcedN?: number) {
  if (!isPlain(args)) throw new Error("arguments must be an object with A, B and n");
  const C = core();
  const home = C.start();
  const A = readPoint(args.A, "A", home.A);
  const B = readPoint(args.B, "B", home.B);
  const n = forcedN ?? readN(args, C.DEFAULT_N, C);
  const s = C.start({ A, B, n, names: args.names !== false, hint: args.hint !== false });
  const g = C.compute(s);
  if (!g) throw new Error("the core cannot draw this position: A and B must be finite points");
  return { C, s, g, f: C.facts(s) };
}

const same = (p: Pt | null, q: Pt, eps = 1e-9): boolean =>
  p !== null && Math.hypot(p.x - q.x, p.y - q.y) < eps;

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State, g: Geometry, f: Facts | null) {
  const expectedAP = g.AB / g.n;
  const ratios = f ? [f.ratioAP_AE, f.ratioAE_AC, f.ratioEP_EC] : [];
  const centreGap = g.n * g.AB / 2;
  return {
    n: g.n,
    points: {
      A: pt(g.A), B: pt(g.B), C: pt(g.C), O: pt(g.O),
      E: pt(g.E), D: pt(g.D), P: pt(g.P),
    },
    lengths: {
      AB: r6(g.AB), AC: r6(g.AC), AE: r6(g.AE), EC: r6(g.EC),
      EP: r6(g.EP), AP: r6(g.AP), expectedAP: r6(expectedAP),
    },
    ratioChain: {
      APoverAE: sig(f?.ratioAP_AE), AEoverAC: sig(f?.ratioAE_AC),
      EPoverEC: sig(f?.ratioEP_EC), oneOverN: r6(1 / g.n),
      allEqualOneOverN: f !== null &&
        ratios.every((r) => Number.isFinite(r) && Math.abs(r - 1 / g.n) < 1e-9),
    },
    rightAngles: {
      AEC: sig(f?.rightAEC), APE: sig(f?.rightAPE),
      bothRight: f !== null && Math.abs(f.rightAEC) < 1e-6 && Math.abs(f.rightAPE) < 1e-6,
    },
    commonProjection: f?.commonProjection === true,
    marks: f ? {
      positions: f.marks.map(pt), stepLengths: f.pieces.map(r6), lastDotIsC: f.lastDotIsC,
    } : null,
    midpointOfAB: f ? r6(f.midpointForTwo) : null,
    apEqualsABoverN: f !== null && g.finiteGeometry && Math.abs(g.AP - expectedAP) < 1e-6,
    centreGap: r6(centreGap),
    centreCoincidence: centreGap <= 1,
    collapsed: same(g.E, g.A) && same(g.D, g.A) && same(g.P, g.A) && g.AP === 0,
    bLeftOfA: g.B.x < g.A.x,
    // B is a step on AC only when it sits at A + AB, to the right of A.
    bOnStepChain: Math.abs(g.B.x - (g.A.x + g.AB)) < 1e-9 && Math.abs(g.B.y - g.A.y) < 1e-9,
    finiteGeometry: g.finiteGeometry,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

const DIVISION_NOTE =
  "E is on the circle A(B), so AE = AB, and C was placed at AC = N·AB = N·AE. The right triangles AEC and APE share the angle at A, so AP/AE = AE/AC = EP/EC = 1/N and AP = AE²/AC = AB/N. The core's dots mark A + 2AB, ..., A + NAB = C.";
const BISECTION_NOTE =
  "At N = 2 the circle on AC as diameter is centred at B: its centre O coincides with B. Similar triangles then put P at the midpoint of AB, the familiar bisection this construction generalises.";
const COLLAPSE_NOTE =
  "The applet's circle-intersection routine returns its first centre twice when the two centres are within one pixel in both coordinates. Here the centres A and O are N·AB/2 apart; when that is at most 1, E = D = P = A and AP = 0, not AB/N. Spread A and B apart to get the genuine division.";
const PAST_B_NOTE =
  "Dragging A to the right of B leaves B on the left while C is still A + N·AB to the right. The two circles still cross and AP = AB/N still holds, but B is no longer one of the equal steps along AC, which run from A to the right.";

export function actions(): GameActions {
  return {
    division_ratio: {
      describe:
        "For a horizontal segment AB and N from 2 to 20 (A and B as {x, y} or [x, y] on the page's 400 x 250 board, defaulting to the opening picture), draw the circle centred at A through B and the circle on AC as diameter, where AC = N·AB. Returns the two intersections E and D, their common projection P, the lengths AB, AC, AE, AP, EP and EC, the three similar-triangle ratios, the two right angles, the dots marking AC in N equal steps, and whether AP = AB/N.",
      args: '{ "A": [103, 115], "B": [150, 115], "n": 3 }',
      run: (args) => {
        const { C, s, g, f } = build(args);
        return { ...reading(C, s, g, f), note: DIVISION_NOTE };
      },
    },

    bisect_n2: {
      describe:
        "Fix N at 2 for the same draggable endpoints A and B and bisect AB with the two circles. The action reports that the diameter circle's centre O is exactly B, that the right-triangle ratios are 1/2, that AP = AB/2, and that P's distance from the midpoint of AB is zero. Any n in the arguments is ignored.",
      args: '{ "A": [100, 115], "B": [200, 115] }',
      run: (args) => {
        const { C, s, g, f } = build(args, 2);
        return {
          ...reading(C, s, g, f),
          circleOnACCentredAtB: same(pt(g.circleAC.c), g.B),
          PIsMidpointOfAB: f !== null && Math.abs(f.midpointForTwo) < 1e-6,
          note: BISECTION_NOTE,
        };
      },
    },

    one_pixel_collapse: {
      describe:
        "Diagnose the applet's one-pixel centre coincidence for A, B and N: when N·AB/2 ≤ 1 the circle centres A and O are within a pixel, the core's intersection routine returns A twice, and the measured AP is 0 while AB/N is positive. Returns the centre gap, the measured AP, the formula's expected AP, whether the picture collapsed and whether the ratios still hold; use a longer AB to escape the exception.",
      args: '{ "A": [100, 115], "B": [100.4, 115], "n": 3 }',
      run: (args) => {
        const { C, s, g, f } = build(args);
        const r = reading(C, s, g, f);
        return {
          ...r,
          formulaWouldBe: r.lengths.expectedAP,
          measuredAP: r.lengths.AP,
          note: r.centreCoincidence
            ? COLLAPSE_NOTE
            : "The circle centres are more than a pixel apart, so the ordinary AP = AB/N division applies; shorten AB or lower N to see the collapse.",
        };
      },
    },

    a_past_b: {
      describe:
        "Drag A past B (A to the right of B) with AC still laid off from A to the right. The core still draws both circles with their crossing E and projection P and still gives AP = AB/N, but B is no longer a step from A along AC; the equal-step marks run from A toward C. Returns the same measurements plus whether B is left of A and whether B is on the step chain.",
      args: '{ "A": [250, 115], "B": [100, 115], "n": 3 }',
      run: (args) => {
        const { C, s, g, f } = build(args);
        return { ...reading(C, s, g, f), note: PAST_B_NOTE };
      },
    },
  };
}

/** A saved derived point as the page wrote it, or null when it saved none. */
function savedPt(v: unknown): Pt | null {
  if (!isPlain(v)) return null;
  const x = Number(v.x), y = Number(v.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x: r6(x), y: r6(y) } : null;
}
const gapPt = (a: Pt | null, b: Pt | null): number | null =>
  a && b ? Math.hypot(a.x - b.x, a.y - b.y) : null;
const gapNum = (a: number | null, b: number | null): number | null =>
  a !== null && b !== null ? Math.abs(a - b) : null;

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Pythagorean Segment Division state version ${stateVersion}`);
  }
  const { C, s, g, f } = build(state);
  const r = reading(C, s, g, f);
  const saved = {
    C: savedPt(state.C), E: savedPt(state.E), D: savedPt(state.D), P: savedPt(state.P),
    AB: val(state.AB), AP: val(state.AP),
  };
  const fresh = {
    C: pt(g.C), E: pt(g.E), D: pt(g.D), P: pt(g.P),
    AB: r6(g.AB), AP: r6(g.AP),
  };
  const errors = {
    C: gapPt(saved.C, fresh.C), E: gapPt(saved.E, fresh.E),
    D: gapPt(saved.D, fresh.D), P: gapPt(saved.P, fresh.P),
    AB: gapNum(saved.AB, fresh.AB), AP: gapNum(saved.AP, fresh.AP),
  };
  const found = Object.values(errors).filter((e): e is number => e !== null);
  return {
    stateVersion,
    // Exactly what the page saved with Track.state.
    A: pt(s.A), B: pt(s.B), n: s.n, names: s.names, hint: s.hint,
    ...saved,
    // The core's reading of the same position.
    reading: r,
    savedDerivedCheck: {
      agrees: found.length === 6 && found.every((e) => e < 1e-6),
      maxError: found.length ? r6(Math.max(...found)) : null,
      errors: Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, sig(v)])),
    },
    note:
      "Track.state saves the two levelled endpoints, N, the two Show boxes and the derived C, E, D, P, AB and AP. The core rebuilds the two circles, their intersections and the common projection from A, B and N, and compares its measurements with the saved ones. "
      + `${DIVISION_NOTE} ${COLLAPSE_NOTE} ${PAST_B_NOTE}`,
  };
}
