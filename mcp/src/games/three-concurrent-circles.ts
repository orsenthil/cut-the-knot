/*
 * run_game_logic actions and saved-position reader for Three Concurrent Circles.
 *
 * The real core is three-concurrent-circles/three-concurrent-circles-core.js
 * (global ThreeConcurrentCirclesCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: three circles meet at a common point A, and their three
 * other pairwise intersections B, C, D lie on a horizontal line. Their centers
 * O1 (circumcenter of ABC), O2 (of ABD) and O3 (of ACD) form a triangle whose
 * circumcircle always passes through A. By Nathan Bowler's observation, the
 * lines of centers O1O2, O1O3, O2O3 are the perpendicular bisectors of chords
 * AB, AC, AD, so the midpoints Mb, Mc, Md are the feet of the perpendiculars
 * from A to the sides of triangle O1O2O3 and lie on a line parallel to BCD
 * (the Simson-Wallace line of A).
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Span = { p: Pt; q: Pt };
type Flags = {
  showNames: boolean;
  showHint: boolean;
  showMidpoints: boolean;
};
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
} & Flags;
type Facts = {
  noDraw: boolean;
  A: Pt;
  B: Pt;
  C: Pt;
  D: Pt;
  lineY: number;
  circleABC: Circle | null;
  circleABD: Circle | null;
  circleACD: Circle | null;
  circleO: Circle | null;
  O1: Pt | null;
  O2: Pt | null;
  O3: Pt | null;
  Mb: Pt | null;
  Mc: Pt | null;
  Md: Pt | null;
  hintSpans: {
    ab: Span;
    ac: Span;
    ad: Span;
  } | null;
  angles: {
    ADB: number | null;
    AO2O1: number | null;
    AO3O1: number | null;
  } | null;
  concyclicError: number | null;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  distance(p: Pt, q: Pt): number;
  foot(p: Pt, q: Pt, r: Pt): Pt | null;
};

const POINTS = ["A", "B", "C", "D"] as const;
const LINE_POINTS = ["B", "C", "D"] as const;
const FLAGS = ["showNames", "showHint", "showMidpoints"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeConcurrentCirclesCore: Core }>)["three-concurrent-circles"].ThreeConcurrentCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const deg = (rad: number | null): number | null => (rad === null ? null : r6((rad * 180) / Math.PI));
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });
const span = (s: Span): { from: Pt | null; to: Pt | null } => ({ from: pt(s.p), to: pt(s.q) });

/** The page clamps each handle inside its 400 x 300 canvas with the core's 4-unit margin. */
function point(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const { margin, width, height } = C.APPLET;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < margin || x > width - margin || y < margin || y > height - margin) {
    throw new Error(`${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`);
  }
  return { x, y };
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's state with the core's own withPoint/withFlag. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...POINTS, ...FLAGS], label);
  const A = point(C, source.A, `${label} A`);
  const B = point(C, source.B, `${label} B`);
  const Cp = point(C, source.C, `${label} C`);
  const D = point(C, source.D, `${label} D`);
  if (B.y !== Cp.y || Cp.y !== D.y) {
    throw new Error(`${label} B, C and D must lie on the same horizontal line`);
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
  }
  if (!source.showHint && source.showMidpoints) {
    throw new Error(`${label} showMidpoints cannot be true when showHint is false`);
  }
  let s = C.start();
  s = C.withPoint(s, "A", A);
  s = C.withPoint(s, "B", B);
  s = C.withPoint(s, "C", Cp);
  s = C.withPoint(s, "D", D);
  for (const flag of FLAGS) s = C.withFlag(s, flag, source[flag] as boolean);
  return s;
}

/** Tool arguments start from the opening picture; any of A, B, C, D and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(POINTS as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  if ("A" in args) s = C.withPoint(s, "A", point(C, args.A, 'argument "A"'));
  let lineY: number | null = null;
  for (const name of LINE_POINTS) {
    if (name in args) {
      const p = point(C, args[name], `argument "${name}"`);
      if (lineY !== null && p.y !== lineY) {
        throw new Error("arguments B, C and D must share the same y coordinate");
      }
      lineY = p.y;
      s = C.withPoint(s, name, p);
    }
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      if (flag === "showMidpoints" && args[flag] === true && !s.showHint) {
        throw new Error('argument "showMidpoints" requires showHint to be true');
      }
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showHint: s.showHint,
    showMidpoints: s.showMidpoints,
  };
}

function angleRelation(a: number, b: number): "equal" | "supplementary" | "neither" {
  if (Math.abs(a - b) < 1e-5) return "equal";
  if (Math.abs(a + b - Math.PI) < 1e-5) return "supplementary";
  return "neither";
}

/** The whole picture from one compute(); null fields mean the circles collapsed. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    valid: !g.noDraw,
    points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    lineY: r6(g.lineY),
    circles: {
      ABC: circle(g.circleABC),
      ABD: circle(g.circleABD),
      ACD: circle(g.circleACD),
    },
    centers: { O1: pt(g.O1), O2: pt(g.O2), O3: pt(g.O3) },
    centerCircle: circle(g.circleO),
    midpoints: { Mb: pt(g.Mb), Mc: pt(g.Mc), Md: pt(g.Md) },
    hintSpans: g.hintSpans
      ? { ab: span(g.hintSpans.ab), ac: span(g.hintSpans.ac), ad: span(g.hintSpans.ad) }
      : null,
    anglesDegrees: g.angles
      ? { ADB: deg(g.angles.ADB), AO2O1: deg(g.angles.AO2O1), AO3O1: deg(g.angles.AO3O1) }
      : null,
    concyclicError: g.concyclicError === null ? null : r6(g.concyclicError),
    shown: shownFlags(s),
    note:
      "O1 is the circumcenter of ABC, O2 of ABD, and O3 of ACD. When A is off line BCD and B, C, D are distinct, the circumcircle of O1O2O3 always passes through A.",
  };
}

/** Check that A, O1, O2, O3 all lie on the circumcircle of O1O2O3. */
function concyclicCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.noDraw || !g.circleO || !g.O1 || !g.O2 || !g.O3 || g.concyclicError === null) {
    return {
      found: false,
      note: "A lies on line BCD or two of B, C, D coincide, so the circles collapse.",
    };
  }
  const c = g.circleO;
  const dA = C.distance(c.center, g.A);
  const d1 = C.distance(c.center, g.O1);
  const d2 = C.distance(c.center, g.O2);
  const d3 = C.distance(c.center, g.O3);
  const tolerance = 1e-6 * Math.max(1, c.radius);
  return {
    found: true,
    centerCircle: circle(c),
    distancesFromCenter: { A: r6(dA), O1: r6(d1), O2: r6(d2), O3: r6(d3) },
    concyclicError: r6(g.concyclicError),
    tolerance: r6(tolerance),
    allOnCircle:
      Math.abs(dA - c.radius) < tolerance &&
      Math.abs(d1 - c.radius) < tolerance &&
      Math.abs(d2 - c.radius) < tolerance &&
      Math.abs(d3 - c.radius) < tolerance,
    note:
      "The core builds the circumcircle of O1, O2, O3 and measures |dist(A, center) - radius|; A lies on that same circle.",
  };
}

/** Nathan Bowler's Simson-Wallace line proof: feet from A to O1O2, O1O3, O2O3 are Mb, Mc, Md. */
function simsonLineCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.noDraw || !g.O1 || !g.O2 || !g.O3 || !g.Mb || !g.Mc || !g.Md) {
    return {
      found: false,
      note: "A lies on line BCD or two of B, C, D coincide, so there is no center triangle O1O2O3.",
    };
  }
  const fAB = C.foot(g.A, g.O1, g.O2);
  const fAC = C.foot(g.A, g.O1, g.O3);
  const fAD = C.foot(g.A, g.O2, g.O3);
  if (!fAB || !fAC || !fAD) {
    return {
      found: false,
      note: "Two centers coincide, so a side of triangle O1O2O3 collapsed.",
    };
  }
  const errB = C.distance(fAB, g.Mb);
  const errC = C.distance(fAC, g.Mc);
  const errD = C.distance(fAD, g.Md);
  const scale = Math.max(1, g.circleO ? g.circleO.radius : 1);
  const tolerance = 1e-6 * scale;
  const parallelToBCD =
    Math.abs(g.Mb.y - g.Mc.y) < 1e-9 &&
    Math.abs(g.Mc.y - g.Md.y) < 1e-9 &&
    Math.abs(g.Mb.y - (g.A.y + g.lineY) / 2) < 1e-9;
  const feetMatchMidpoints = errB < tolerance && errC < tolerance && errD < tolerance;
  return {
    found: true,
    feet: { onO1O2: pt(fAB), onO1O3: pt(fAC), onO2O3: pt(fAD) },
    midpoints: { Mb: pt(g.Mb), Mc: pt(g.Mc), Md: pt(g.Md) },
    footToMidpointErrors: { Mb: r6(errB), Mc: r6(errC), Md: r6(errD) },
    midpointLineY: r6(g.Mb.y),
    parallelToBCD,
    feetMatchMidpoints,
    holds: parallelToBCD && feetMatchMidpoints,
    note:
      "O1O2, O1O3, O2O3 are the perpendicular bisectors of chords AB, AC, AD, so the feet from A to the sides of O1O2O3 are the midpoints Mb, Mc, Md on the horizontal line halfway between A and BCD.",
  };
}

/** The hint's angle chase: ∠AO2O1 and ∠AO3O1 are each equal or supplementary to ∠ADB. */
function angleChaseCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.noDraw || !g.angles || g.angles.ADB === null || g.angles.AO2O1 === null || g.angles.AO3O1 === null) {
    return {
      found: false,
      note: "A lies on line BCD or two of B, C, D coincide, so the hint angles are undefined.",
    };
  }
  const { ADB, AO2O1, AO3O1 } = g.angles;
  const o2ToADB = angleRelation(AO2O1, ADB);
  const o3ToADB = angleRelation(AO3O1, ADB);
  const o2ToO3 = angleRelation(AO2O1, AO3O1);
  return {
    found: true,
    anglesDegrees: { ADB: deg(ADB), AO2O1: deg(AO2O1), AO3O1: deg(AO3O1) },
    relations: {
      AO2O1ToADB: o2ToADB,
      AO3O1ToADB: o3ToADB,
      AO2O1ToAO3O1: o2ToO3,
    },
    holds: o2ToADB !== "neither" && o3ToADB !== "neither" && o2ToO3 !== "neither",
    note:
      "Both ∠AO2O1 and ∠AO3O1 are equal or supplementary to ∠ADB, hence equal or supplementary to each other, which places A on the circumcircle of O1O2O3.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Concurrent Circles on the page's 400 by 300 board (y down) and report the three circles ABC, ABD, ACD, their centers O1, O2, O3, the center circle through A, the chord midpoints Mb, Mc, Md, the hint bisector spans and the hint angles. A, B, C, D are {x,y} points inside the board (B, C, D share a horizontal line); showNames, showHint and showMidpoints are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 164, "y": 60 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    concyclic_check: {
      describe:
        "Build the circumcircle of O1, O2, O3 with the real core and check that A lies on it at the same radius. Accepts the same A, B, C, D and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return concyclicCheck(C, stateFromArgs(C, args));
      },
    },
    simson_line: {
      describe:
        "Drop perpendiculars from A to the sides O1O2, O1O3, O2O3 of the center triangle and verify they land on the chord midpoints Mb, Mc, Md on a horizontal line parallel to BCD (the Simson-Wallace line of A). Accepts the same A, B, C, D and show flags as picture.",
      args: '{ "A": { "x": 260, "y": 100 }, "B": { "x": 60, "y": 220 }, "showHint": true, "showMidpoints": true }',
      run: (args) => {
        const C = core();
        return simsonLineCheck(C, stateFromArgs(C, args));
      },
    },
    angle_chase: {
      describe:
        "Measure ∠ADB, ∠AO2O1 and ∠AO3O1 with the core and check whether each center angle is equal or supplementary to ∠ADB (and to each other). Accepts the same A, B, C, D and show flags as picture.",
      args: '{ "C": { "x": 360, "y": 240 } }',
      run: (args) => {
        const C = core();
        return angleChaseCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Concurrent Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Concurrent Circles position");
  const opening = C.start();
  const openingPicture =
    POINTS.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    concyclicCheck: concyclicCheck(C, s),
    simsonLineCheck: simsonLineCheck(C, s),
    angleChaseCheck: angleChaseCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved configuration is rebuilt with the same core the page draws with; placing A on line BCD or coinciding two of B, C, D collapses the circles and the checks report that they found nothing.",
  };
}
