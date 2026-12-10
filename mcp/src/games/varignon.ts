/*
 * run_game_logic actions and saved-position reader for Varignon's
 * Parallelogram.
 *
 * The real core is varignon/varignon-core.js (global VarignonCore), copied
 * into src/generated/cores/ at build time. See _shared.ts for the module
 * shape.
 *
 * Joining the midpoints E, F, G, H of the sides AB, BC, CD, DA of a
 * quadrilateral ABCD always gives a parallelogram: in triangle ABC the
 * segment EF joins two side midpoints, so EF is parallel to the diagonal
 * AC and half as long, GH does the same in triangle ADC, and likewise FG
 * and HE are parallel to BD and half its length. Hence
 * perimeter(EFGH) = AC/2 + BD/2 + AC/2 + BD/2 = AC + BD (the diagonals of
 * ABCD, not EFGH's own diagonals EG + FH), the signed area of EFGH is half
 * the signed area of ABCD, and the bimedians EG and FH bisect each other
 * at the mean of the four corners. Ordinary (unsigned) area halves only
 * for a simple quadrilateral (convex or concave); for a crossed bow-tie
 * only the signed areas halve, so the core reports the ordinary-area
 * claim as null there. This is an illustration: no win or loss.
 */

import { cores } from "../generated/cores.js";
import type { GameActions, Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  options: { showDiagonals: boolean };
  explored: boolean;
};
type Claims = {
  parallelogram: boolean;
  sidesParallelToDiagonals: boolean;
  sidesHalfTheDiagonals: boolean;
  perimeterEqualsDiagonalSum: boolean;
  signedAreaHalf: boolean;
  bimediansBisectEachOther: boolean;
  areaHalf: boolean | null;
};
type Measures = {
  parallelogramError: number;
  sideDiagonalCrossError: number;
  sideLengthError: number;
  perimeterError: number;
  signedAreaError: number;
  bimedianError: number;
  tol: number;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt; G: Pt; H: Pt; O: Pt;
  kind: string;
  quadSignedArea: number;
  varignonSignedArea: number;
  quadArea: number;
  varignonArea: number;
  quadPerimeter: number;
  varignonPerimeter: number;
  diagonalSum: number;
  varignonDiagonalSum: number;
  measures: Measures;
  claims: Claims;
  tol: number;
};

interface VarignonCore {
  VIEW: { x: number; y: number; width: number; height: number };
  start(options?: { showDiagonals?: boolean }): State;
  geometry(state: State): Geometry | null;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry | null;
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  describe(state: State): string;
}

const core = (): VarignonCore => cores["varignon"].VarignonCore as unknown as VarignonCore;
type Core = VarignonCore;

/** Round for display only; the claims and measures below stay unrounded. */
const round = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Pt): Pt => ({ x: round(p.x), y: round(p.y) });
const finiteOrNull = (v: number): number | null => (Number.isFinite(v) ? v : null);

/** A point may be [x, y] or {x, y}; missing or non-finite coordinates are rejected. */
function readPoint(value: unknown, label: string): Pt {
  if (value === undefined || value === null) {
    throw new Error(`missing argument "${label}": give [x, y] or { "x": ..., "y": ... }`);
  }
  let x: unknown, y: unknown;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(`argument "${label}" must be [x, y]`);
    [x, y] = value;
  } else if (typeof value === "object") {
    const o = value as Json;
    x = o.x; y = o.y;
  } else {
    throw new Error(`argument "${label}" must be [x, y] or { x, y }, got ${JSON.stringify(value)}`);
  }
  if (x === undefined || x === null || y === undefined || y === null) {
    throw new Error(`argument "${label}" needs both x and y, got ${JSON.stringify(value)}`);
  }
  const xn = Number(x), yn = Number(y);
  if (!Number.isFinite(xn) || !Number.isFinite(yn)) {
    throw new Error(`argument "${label}" needs finite numeric x and y, got ${JSON.stringify(value)}`);
  }
  return { x: xn, y: yn };
}

const CORNER_KEYS = ["A", "B", "C", "D"] as const;

/** Four corners from "points", or A/B/C/D, or (all absent) the page's start. */
function readCorners(C: Core, args: Json): Pt[] {
  if (args.points !== undefined && args.points !== null) {
    if (!Array.isArray(args.points)) {
      throw new Error('argument "points" must be an array of four [x, y] corners A, B, C, D');
    }
    if (args.points.length !== 4) {
      throw new Error(`argument "points" must have four corners A, B, C and D, got ${args.points.length}`);
    }
    return args.points.map((p, i) => readPoint(p, `points[${i}]`));
  }
  if (CORNER_KEYS.every((k) => args[k] === undefined || args[k] === null)) {
    const s = C.start();
    return CORNER_KEYS.map((k) => ({ ...s[k] }));
  }
  return CORNER_KEYS.map((k) => readPoint(args[k], k));
}

function readShowDiagonals(args: Json): boolean {
  const v = args.showDiagonals;
  if (v === undefined || v === null) return false;
  if (typeof v !== "boolean") {
    throw new Error(`argument "showDiagonals" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** Build a core state from an action's arguments, then take its geometry. */
function makeGeometry(C: Core, args: Json): { state: State; g: Geometry } {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with corners A, B, C, D (or points), and optionally showDiagonals");
  }
  const [A, B, Cc, D] = readCorners(C, args);
  const state: State = {
    A, B, C: Cc, D,
    options: { showDiagonals: readShowDiagonals(args) },
    explored: true,
  };
  const g = C.geometry(state);
  if (!g) throw new Error("those four corners are missing or non-finite, so no Varignon figure can be built");
  return { state, g };
}

/** Everything the core can say about one quadrilateral and its midpoint figure. */
function reading(C: Core, state: State, g: Geometry) {
  const diagonalAC = C.dist(g.A, g.C);
  const diagonalBD = C.dist(g.B, g.D);
  const sides = [
    { name: "EF", from: "E", to: "F", parallelTo: "AC", length: round(C.dist(g.E, g.F)), halfDiagonal: round(diagonalAC / 2) },
    { name: "FG", from: "F", to: "G", parallelTo: "BD", length: round(C.dist(g.F, g.G)), halfDiagonal: round(diagonalBD / 2) },
    { name: "GH", from: "G", to: "H", parallelTo: "AC", length: round(C.dist(g.G, g.H)), halfDiagonal: round(diagonalAC / 2) },
    { name: "HE", from: "H", to: "E", parallelTo: "BD", length: round(C.dist(g.H, g.E)), halfDiagonal: round(diagonalBD / 2) },
  ];
  const simple = g.kind === "convex" || g.kind === "concave";
  return {
    kind: g.kind,
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    midpoints: { E: pt(g.E), F: pt(g.F), G: pt(g.G), H: pt(g.H) },
    centre: pt(g.O),
    barycentre: pt(g.O),
    sides,
    diagonals: {
      AC: round(diagonalAC),
      BD: round(diagonalBD),
      // The perimeter of EFGH counts each of these twice at half size.
      sum_AC_BD: round(g.diagonalSum),
    },
    bimedians: {
      EG: { from: "E", to: "G", length: round(C.dist(g.E, g.G)), midpoint: pt(C.midpoint(g.E, g.G)) },
      FH: { from: "F", to: "H", length: round(C.dist(g.F, g.H)), midpoint: pt(C.midpoint(g.F, g.H)) },
      // EFGH's own diagonals: their sum is not the perimeter (see perimeters).
      sum_EG_FH: round(g.varignonDiagonalSum),
      commonMidpoint: pt(g.O),
      bisectEachOther: g.claims.bimediansBisectEachOther,
    },
    perimeters: {
      quadrilateral: round(g.quadPerimeter),
      varignon: round(g.varignonPerimeter),
      diagonalSum_AC_BD: round(g.diagonalSum),
      varignonDiagonalSum_EG_FH: round(g.varignonDiagonalSum),
      varignonEqualsDiagonalSum: g.claims.perimeterEqualsDiagonalSum,
    },
    areas: {
      quadrilateral: round(g.quadArea),
      quadrilateralSigned: round(g.quadSignedArea),
      varignon: round(g.varignonArea),
      varignonSigned: round(g.varignonSignedArea),
      // null unless the quadrilateral is simple (convex or concave).
      varignonIsHalfQuadrilateral: g.claims.areaHalf,
      signedAreaHalf: g.claims.signedAreaHalf,
      ratioVarignonToQuadrilateral: g.quadArea > 0 ? round(g.varignonArea / g.quadArea) : null,
    },
    claims: { ...g.claims },
    measures: {
      parallelogramError: finiteOrNull(g.measures.parallelogramError),
      sideDiagonalCrossError: finiteOrNull(g.measures.sideDiagonalCrossError),
      sideLengthError: finiteOrNull(g.measures.sideLengthError),
      perimeterError: finiteOrNull(g.measures.perimeterError),
      signedAreaError: finiteOrNull(g.measures.signedAreaError),
      bimedianError: finiteOrNull(g.measures.bimedianError),
      tol: g.measures.tol,
    },
    tolerance: g.tol,
    showDiagonals: state.options.showDiagonals,
    description: C.describe(state),
    note: simple
      ? "EF and GH are parallel to AC and half its length, and FG and HE are parallel to BD and half its length, " +
        "so EFGH is a parallelogram, its perimeter is AC + BD, and its (unsigned) area is half of ABCD's. " +
        "That perimeter sum uses ABCD's diagonals AC and BD, not EFGH's own diagonals EG + FH."
      : g.kind === "crossed"
        ? "The quadrilateral crosses itself, so only signed areas halve: signedAreaHalf holds, but the ordinary-area " +
          "claim (areaHalf) is null, not applicable. The parallelogram, the side/diagonal relations, the perimeter " +
          "identity perimeter(EFGH) = AC + BD and the bimedian bisection still hold. " +
          "That perimeter sum uses ABCD's diagonals, not EG + FH."
        : "The four corners are repeated, collinear or otherwise squashed flat, so the ordinary-area claim is null; " +
          "the midpoint algebra (parallelogram, perimeter(EFGH) = AC + BD from ABCD's diagonals, not EG + FH, signed-area " +
          "halving and bimedian bisection) is still reported by the core.",
  };
}

/** Each Varignon claim checked separately, with the numbers behind it. */
function checkClaims(C: Core, state: State, g: Geometry) {
  const r = reading(C, state, g);
  const checks = [
    {
      claim: "parallelogram",
      holds: g.claims.parallelogram,
      error: finiteOrNull(g.measures.parallelogramError),
      detail: "EF equals GH and FG equals HE as vectors, so opposite sides are parallel and equal.",
    },
    {
      claim: "sidesParallelToDiagonals",
      holds: g.claims.sidesParallelToDiagonals,
      scaledError: finiteOrNull(g.measures.sideDiagonalCrossError),
      detail: "EF and GH run parallel to AC; FG and HE run parallel to BD.",
    },
    {
      claim: "sidesHalfTheDiagonals",
      holds: g.claims.sidesHalfTheDiagonals,
      error: finiteOrNull(g.measures.sideLengthError),
      detail: "Each side of EFGH is half the diagonal it is parallel to (see the sides lengths).",
    },
    {
      claim: "perimeterEqualsDiagonalSum",
      holds: g.claims.perimeterEqualsDiagonalSum,
      error: finiteOrNull(g.measures.perimeterError),
      varignonPerimeter: round(g.varignonPerimeter),
      diagonalSum_AC_BD: round(g.diagonalSum),
      varignonDiagonalSum_EG_FH: round(g.varignonDiagonalSum),
      detail: "perimeter(EFGH) = AC/2 + BD/2 + AC/2 + BD/2 = AC + BD, ABCD's diagonals — not EG + FH.",
    },
    {
      claim: "signedAreaHalf",
      holds: g.claims.signedAreaHalf,
      error: finiteOrNull(g.measures.signedAreaError),
      varignonSignedArea: round(g.varignonSignedArea),
      halfQuadrilateralSignedArea: round(g.quadSignedArea / 2),
      detail: "Signed (shoelace) area of EFGH is half the signed area of ABCD, for every quadrilateral.",
    },
    {
      claim: "areaHalf",
      holds: g.claims.areaHalf,
      applies: g.kind === "convex" || g.kind === "concave",
      detail: g.kind === "convex" || g.kind === "concave"
        ? "Ordinary areas halve too, because ABCD is simple (convex or concave)."
        : "Not applicable (holds is null): only signed areas halve when ABCD is crossed or degenerate.",
    },
    {
      claim: "bimediansBisectEachOther",
      holds: g.claims.bimediansBisectEachOther,
      error: finiteOrNull(g.measures.bimedianError),
      centre: pt(g.O),
      detail: "EG and FH share the midpoint O, the mean (A + B + C + D) / 4 of the four corners.",
    },
  ];
  return {
    ...r,
    checks,
    // A null areaHalf (crossed/degenerate) does not count as a failure.
    allApplicableClaimsHold: checks.every((c) => c.holds !== false),
    failed: checks.filter((c) => c.holds === false).map((c) => c.claim),
  };
}

const CONSTRUCT_ARGS =
  '{ "A": [80, 80], "B": [320, 80], "C": [320, 320], "D": [80, 320], "showDiagonals": true }';
const CHECK_ARGS =
  '{ "points": [[80, 80], [320, 240], [80, 240], [320, 80]] }';

export function actions(): GameActions {
  return {
    construct: {
      describe:
        "Build Varignon's parallelogram for a quadrilateral ABCD: give the corners as points [[x,y],[x,y],[x,y],[x,y]] or as A, B, C, D ([x,y] or {x,y}; omit both for the page's starting diagram), with optional showDiagonals. Reports the side midpoints E, F, G, H, their centre O, every side beside the diagonal it is parallel to and half of, both diagonal sums AC+BD and EG+FH, perimeters, signed and unsigned areas, the kind (convex, concave, crossed or degenerate) and all of the core's claims. By the midpoint theorem EF and GH are parallel to AC and half as long, FG and HE parallel to BD, so EFGH is always a parallelogram with perimeter AC+BD and half the signed area.",
      args: CONSTRUCT_ARGS,
      run: (args) => {
        const C = core();
        const { state, g } = makeGeometry(C, args);
        return reading(C, state, g);
      },
    },
    check_claims: {
      describe:
        "Check each Varignon claim separately for a quadrilateral ABCD (points or A, B, C, D as in construct): that EFGH is a parallelogram, its sides are parallel to and half the diagonals AC and BD, its perimeter equals AC+BD (not EG+FH), its signed area is half of ABCD's, its ordinary area is half when it is convex or concave, and the bimedians EG and FH bisect each other at the corner mean. Reports every check with its error against the core's tolerance, whether the ordinary-area claim applies (null for crossed or degenerate quadrilaterals, where only signed areas halve), and whether all applicable claims hold.",
      args: CHECK_ARGS,
      run: (args) => {
        const C = core();
        const { state, g } = makeGeometry(C, args);
        return checkClaims(C, state, g);
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Varignon state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Varignon position must be an object with corners A, B, C and D");
  }
  const C = core();
  // The page always saves A-D (see varignon.js); E-H, O, kind, claims and
  // measures only in its non-degenerate branch, so those are optional here.
  const corners = CORNER_KEYS.map((k) => readPoint(state[k], k));
  const geomState: State = {
    A: corners[0], B: corners[1], C: corners[2], D: corners[3],
    options: { showDiagonals: readShowDiagonals(state) },
    explored: true,
  };
  const g = C.geometry(geomState);
  if (!g) throw new Error("saved Varignon corners are missing or non-finite, so the position cannot be rebuilt");
  const r = reading(C, geomState, g);

  const savedPoint = (key: string): Pt | null =>
    state[key] === undefined || state[key] === null ? null : pt(readPoint(state[key], key));
  const closeTo = (saved: Pt | null, actual: Pt): boolean | null =>
    saved === null ? null : Math.abs(saved.x - actual.x) <= 1e-6 && Math.abs(saved.y - actual.y) <= 1e-6;

  const midKeys = ["E", "F", "G", "H"] as const;
  const savedMidpoints = midKeys.map((k) => savedPoint(k));
  const midpointsMatch = savedMidpoints.some((p) => p === null)
    ? null
    : midKeys.every((k, i) => closeTo(savedMidpoints[i], g[k]) === true);
  const savedClaims =
    state.claims !== null && typeof state.claims === "object" && !Array.isArray(state.claims)
      ? (state.claims as Json)
      : null;
  const claimsMatch = savedClaims === null
    ? null
    : (Object.keys(g.claims) as (keyof Claims)[]).every((k) => savedClaims[k] === g.claims[k]);

  return {
    ...state,
    stateVersion,
    saved: {
      corners: { A: savedPoint("A"), B: savedPoint("B"), C: savedPoint("C"), D: savedPoint("D") },
      midpoints: { E: savedMidpoints[0], F: savedMidpoints[1], G: savedMidpoints[2], H: savedMidpoints[3] },
      centre: savedPoint("O"),
      kind: state.kind ?? null,
      showDiagonals: state.showDiagonals ?? null,
      claims: state.claims ?? null,
      measures: state.measures ?? null,
    },
    matchesSaved: {
      kind: typeof state.kind === "string" ? state.kind === g.kind : null,
      midpoints: midpointsMatch,
      centre: closeTo(savedPoint("O"), g.O),
      claims: claimsMatch,
      showDiagonals: state.showDiagonals === undefined || state.showDiagonals === null
        ? null : state.showDiagonals === geomState.options.showDiagonals,
    },
    reading: r,
    note:
      "Track.state saved the corners A-D and, in the non-degenerate branch, the midpoints E-H, the centre O, " +
      "the kind, the showDiagonals box, and the claims and measures the page drew. The reading recomputes all of " +
      "them with the same core from A-D alone: " + r.description,
  };
}
