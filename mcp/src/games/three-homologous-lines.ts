/*
 * run_game_logic actions and saved-position reader for Three Homologous Lines.
 *
 * The real core is three-homologous-lines/three-homologous-lines-core.js
 * (global ThreeHomologousLinesCore), copied into src/generated/cores/ at build
 * time. Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: three directed segments A1B1, A2B2, A3B3 represent three
 * directly similar figures. Their lines meet pairwise at D1, D2, D3, and the
 * centers of spiral similarity mapping one segment to another are O1, O2, O3.
 * Triangles D1D2D3 and O1O2O3 are in perspective: the three lines D1O1, D2O2,
 * D3O3 concur at U on the circle of similitude (the circumcircle of O1O2O3).
 * The two Miquel/Pivot points V (of circles D1A2A3, D2A3A1, D3A1A2) and W (of
 * circles D1B2B3, D2B3B1, D3B1B2) also lie on that same circle.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showTriangle: boolean;
  showCircle: boolean;
  showPerspective: boolean;
  showLines: boolean;
  showCenters: boolean;
  showHintA: boolean;
  showHintB: boolean;
};
type State = { A: Pt[]; B: Pt[] } & Flags;
type Circle = { center: Pt; radius: number };
type Line = { p: Pt; q: Pt };
type Facts = {
  A: Pt[];
  B: Pt[];
  midpoints: Pt[];
  sides: (Line | null)[];
  D: (Pt | null)[];
  O: (Pt | null)[];
  circles: (Circle | null)[][];
  cevians: (Line | null)[];
  u01: Pt | null;
  u12: Pt | null;
  u20: Pt | null;
  U: Pt | null;
  v01: Pt | null;
  v12: Pt | null;
  v20: Pt | null;
  V: Pt | null;
  w01: Pt | null;
  w12: Pt | null;
  w20: Pt | null;
  W: Pt | null;
  circleP: Circle | null;
  simCircle: Circle | null;
  labelCenter: Pt;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  distance(a: Pt, b: Pt): number;
};

const ENDPOINTS = ["A1", "A2", "A3", "B1", "B2", "B3"] as const;
const MIDPOINTS = ["M1", "M2", "M3"] as const;
const HANDLES = [...ENDPOINTS, ...MIDPOINTS] as const;
const FLAGS = [
  "showNames",
  "showTriangle",
  "showCircle",
  "showPerspective",
  "showLines",
  "showCenters",
  "showHintA",
  "showHintB",
] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeHomologousLinesCore: Core }>)["three-homologous-lines"]
    .ThreeHomologousLinesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** The page keeps every segment endpoint inside its canvas, with the core's 4-unit margin. */
function point(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const { margin, width, height } = C.APPLET;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < margin ||
    x > width - margin ||
    y < margin ||
    y > height - margin
  ) {
    throw new Error(
      `${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`
    );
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
  exactFields(source, ["A", "B", ...FLAGS], label);
  if (!Array.isArray(source.A) || source.A.length !== 3) {
    throw new Error(`${label} A must be an array of three points`);
  }
  if (!Array.isArray(source.B) || source.B.length !== 3) {
    throw new Error(`${label} B must be an array of three points`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    s = C.withPoint(s, `A${i + 1}`, point(C, source.A[i], `${label} A[${i}]`));
    s = C.withPoint(s, `B${i + 1}`, point(C, source.B[i], `${label} B[${i}]`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening segments; any handle A1..A3, B1..B3, M1..M3 and any flag may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(HANDLES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of HANDLES) {
    if (name in args) s = C.withPoint(s, name, point(C, args[name], `argument "${name}"`));
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showTriangle: s.showTriangle,
    showCircle: s.showCircle,
    showPerspective: s.showPerspective,
    showLines: s.showLines,
    showCenters: s.showCenters,
    showHintA: s.showHintA,
    showHintB: s.showHintB,
  };
}

function figureScale(C: Core, g: Facts): number {
  const r = g.circleP ? g.circleP.radius : 0;
  return Math.max(1, C.APPLET.width, C.APPLET.height, Number.isFinite(r) ? r : 0);
}

function pointToLineDistance(C: Core, p: Pt, l: Line): number {
  const len = C.distance(l.p, l.q);
  if (len === 0) return Infinity;
  return Math.abs((l.q.x - l.p.x) * (p.y - l.p.y) - (l.q.y - l.p.y) * (p.x - l.p.x)) / len;
}

/** The whole picture from one compute(); null means the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    segments: {
      A1: pt(g.A[0]),
      B1: pt(g.B[0]),
      A2: pt(g.A[1]),
      B2: pt(g.B[1]),
      A3: pt(g.A[2]),
      B3: pt(g.B[2]),
    },
    midpoints: {
      M1: pt(g.midpoints[0]),
      M2: pt(g.midpoints[1]),
      M3: pt(g.midpoints[2]),
    },
    lineIntersectionsD: {
      D1: pt(g.D[0]),
      D2: pt(g.D[1]),
      D3: pt(g.D[2]),
    },
    spiralSimilarityCentersO: {
      O1: pt(g.O[0]),
      O2: pt(g.O[1]),
      O3: pt(g.O[2]),
    },
    cevians: g.cevians.map((l) => (l ? { from: pt(l.p), to: pt(l.q) } : null)),
    perspectiveCenterU: pt(g.U),
    miquelPointV: pt(g.V),
    miquelPointW: pt(g.W),
    circleOfSimilitude: circle(g.circleP),
    oCircumcircle: circle(g.simCircle),
    shown: shownFlags(s),
    note:
      "The lines through A1B1, A2B2, A3B3 meet pairwise at D1, D2, D3; O1, O2, O3 are the spiral similarity centers mapping each pair of segments. The lines D1O1, D2O2, D3O3 concur at U, and U, V, W all lie on the circle of similitude through O1, O2, O3.",
  };
}

/** Pairwise crossings of D1O1, D2O2, D3O3, and how far U is from each line. */
function perspectiveCheck(C: Core, s: State) {
  const g = C.compute(s);
  const { U, u01, u12, u20, cevians } = g;
  const c0 = cevians[0], c1 = cevians[1], c2 = cevians[2];
  if (!U || !u01 || !u12 || !u20 || !c0 || !c1 || !c2) {
    return {
      found: false,
      note: "At least two segments are parallel or collapsed, so there is no full triple of perspective lines D1O1, D2O2, D3O3 to cross.",
    };
  }
  const spread = Math.max(C.distance(u01, u12), C.distance(u12, u20), C.distance(u20, u01));
  const offsets = [c0, c1, c2].map((l) => pointToLineDistance(C, U, l));
  const tolerance = 1e-6 * figureScale(C, g);
  return {
    found: true,
    perspectiveCenterU: pt(U),
    pairwiseIntersections: { u01: pt(u01), u12: pt(u12), u20: pt(u20) },
    maxGapBetweenIntersections: r6(spread),
    offsetsFromUToCevians: offsets.map(r6),
    tolerance: r6(tolerance),
    concurrent: spread < tolerance && offsets.every((d) => d < tolerance),
    note:
      "The core crosses each pair of perspective lines D_i O_i and averages the three intersections to get U; this check measures the gap between those crossings and U's distance to each line.",
  };
}

/** The circle of similitude through O1, O2, O3, with U, V and W all lying on it. */
function circleCheck(C: Core, s: State) {
  const g = C.compute(s);
  const cP = g.circleP;
  const o0 = g.O[0], o1 = g.O[1], o2 = g.O[2];
  const { U, V, W } = g;
  if (!cP || !o0 || !o1 || !o2 || !U || !V || !W) {
    return {
      found: false,
      note: "Parallel or collapsed segments left the circle of similitude or one of O1, O2, O3, U, V, W undefined.",
    };
  }
  const dO1 = C.distance(cP.center, o0);
  const dO2 = C.distance(cP.center, o1);
  const dO3 = C.distance(cP.center, o2);
  const dU = C.distance(cP.center, U);
  const dV = C.distance(cP.center, V);
  const dW = C.distance(cP.center, W);
  const allD = [dO1, dO2, dO3, dU, dV, dW];
  const maxErr = Math.max(...allD.map((d) => Math.abs(d - cP.radius)));
  const tolerance = 1e-6 * figureScale(C, g);
  return {
    found: true,
    circleOfSimilitude: circle(cP),
    oCircumcircle: circle(g.simCircle),
    distancesFromCenter: {
      O1: r6(dO1),
      O2: r6(dO2),
      O3: r6(dO3),
      U: r6(dU),
      V: r6(dV),
      W: r6(dW),
    },
    maxRadialError: r6(maxErr),
    tolerance: r6(tolerance),
    allSixOnCircle: maxErr < tolerance,
    note:
      "The core builds the circle of similitude from U and the two farthest centers O_i; all six points O1, O2, O3, U, V and W lie at the same radius from its center.",
  };
}

/** Miquel/Pivot points V (of circles D1A2A3, D2A3A1, D3A1A2) and W (of circles D1B2B3, D2B3B1, D3B1B2). */
function miquelCheck(C: Core, s: State) {
  const g = C.compute(s);
  const { V, v01, v12, v20, W, w01, w12, w20, circles } = g;
  const a0 = circles[0][0], a1 = circles[1][0], a2 = circles[2][0];
  const b0 = circles[0][1], b1 = circles[1][1], b2 = circles[2][1];
  if (!V || !v01 || !v12 || !v20 || !W || !w01 || !w12 || !w20 || !a0 || !a1 || !a2 || !b0 || !b1 || !b2) {
    return {
      found: false,
      note: "At least one Miquel circle collapsed, so V or W could not be checked across all three circles.",
    };
  }
  const maxGapV = Math.max(C.distance(v01, v12), C.distance(v12, v20), C.distance(v20, v01));
  const maxErrV = Math.max(
    ...[a0, a1, a2].map((c) => Math.abs(C.distance(c.center, V) - c.radius))
  );
  const maxGapW = Math.max(C.distance(w01, w12), C.distance(w12, w20), C.distance(w20, w01));
  const maxErrW = Math.max(
    ...[b0, b1, b2].map((c) => Math.abs(C.distance(c.center, W) - c.radius))
  );
  const tolerance = 1e-6 * figureScale(C, g);
  const vHolds = maxGapV < tolerance && maxErrV < tolerance;
  const wHolds = maxGapW < tolerance && maxErrW < tolerance;
  return {
    found: true,
    miquelPointV: pt(V),
    miquelPointW: pt(W),
    pairwiseV: { v01: pt(v01), v12: pt(v12), v20: pt(v20) },
    pairwiseW: { w01: pt(w01), w12: pt(w12), w20: pt(w20) },
    maxGapV: r6(maxGapV),
    maxGapW: r6(maxGapW),
    maxCircleErrorV: r6(maxErrV),
    maxCircleErrorW: r6(maxErrW),
    tolerance: r6(tolerance),
    vHolds,
    wHolds,
    bothHold: vHolds && wHolds,
    note:
      "V is the common point of circles D1A2A3, D2A3A1, D3A1A2, and W is the common point of circles D1B2B3, D2B3B1, D3B1B2; this check measures the pairwise spread and radial error of each triple.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Homologous Lines on the page's 400 by 300 board (y down) and report the three segments A1B1, A2B2, A3B3, their midpoints M1..M3, line intersections D1..D3, spiral similarity centers O1..O3, perspective lines D_i O_i, perspective center U, Miquel points V and W, and the circle of similitude. A1..A3, B1..B3, M1..M3 are {x,y} points inside the board; the eight show flags are booleans. Anything omitted is as the page opens.",
      args: '{ "A1": { "x": 204, "y": 110 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    perspective_concurrence: {
      describe:
        "Cross the three perspective lines D1O1, D2O2, D3O3 with the real core and check that their pairwise intersections agree at U and that U lies on each line. Accepts the same A1..A3, B1..B3, M1..M3 and show flags as picture.",
      args: '{ "M1": { "x": 220, "y": 160 } }',
      run: (args) => {
        const C = core();
        return perspectiveCheck(C, stateFromArgs(C, args));
      },
    },
    similitude_circle: {
      describe:
        "Measure the core's circle of similitude and check that all six points O1, O2, O3, U, V and W lie on it. Accepts the same A1..A3, B1..B3, M1..M3 and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return circleCheck(C, stateFromArgs(C, args));
      },
    },
    miquel_points: {
      describe:
        "Check that the three A-circles D1A2A3, D2A3A1, D3A1A2 concur at V and the three B-circles D1B2B3, D2B3B1, D3B1B2 concur at W. Accepts the same A1..A3, B1..B3, M1..M3 and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return miquelCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Homologous Lines state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Homologous Lines position");
  const opening = C.start();
  const openingPicture =
    [0, 1, 2].every(
      (i) =>
        s.A[i].x === opening.A[i].x &&
        s.A[i].y === opening.A[i].y &&
        s.B[i].x === opening.B[i].x &&
        s.B[i].y === opening.B[i].y
    ) && FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    perspectiveCheck: perspectiveCheck(C, s),
    similitudeCircleCheck: circleCheck(C, s),
    miquelCheck: miquelCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved segments are rebuilt with the same core the page draws with; parallel or collapsed segments leave some intersections undefined and the checks report that they found nothing.",
  };
}
