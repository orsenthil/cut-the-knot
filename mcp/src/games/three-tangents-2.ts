/*
 * run_game_logic actions and saved-position reader for Three Tangents Theorem II.
 *
 * The real core is three-tangents-2/three-tangents-2-core.js (global
 * ThreeTangents2Core), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The theorem: three non-collinear points A, B, X determine a unique circle
 * (center O). The tangents T_A, T_B, T_X at A, B, X meet pairwise at
 * E = T_A ∩ T_X, F = T_B ∩ T_X, and W = T_A ∩ T_B, forming triangle EFW.
 * Then the three lines AF, BE, and WX are always concurrent at a point G:
 *   - When all three arcs between A, B, X are under 180°, the circle is the
 *     incircle of EFW and G is its Gergonne point.
 *   - When A, B, X lie on one semicircle, the circle is an excircle of EFW
 *     and G is the corresponding external Gergonne point (signed Ceva product
 *     is still +1).
 *   - When two points are diametrically opposite, their tangents are parallel
 *     (one vertex of EFW moves to infinity — the See-Saw Lemma) and the line
 *     through the remaining touchpoint parallel to those tangents still passes
 *     through G.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Line = [Pt, Pt];
type Circle = { center: Pt; radius: number };
type Role = "degenerate" | "parallel" | "incircle" | "excircle";
type PointName = "A" | "B" | "X";
type Flags = { showNames: boolean };
type State = { A: Pt; B: Pt; X: Pt } & Flags;
type Facts = {
  A: Pt;
  B: Pt;
  X: Pt;
  valid: boolean;
  circle: Circle | null;
  tangents: { A: Line; B: Line; X: Line } | null;
  E: Pt | null;
  F: Pt | null;
  W: Pt | null;
  G: Pt | null;
  lines: { AF: Line; BE: Line; WX: Line } | null;
  role: Role;
  concurrencyError: number;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  appletResetPoints(width?: number, height?: number): { X: Pt; A: Pt; B: Pt };
  withPoint(state: State, name: PointName, p: Pt): State;
  withFlag(state: State, flag: keyof Flags, on: boolean): State;
  compute(state: State): Facts;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt | null;
  getCircle(a: Pt, b: Pt, c: Pt): Circle | null;
  tangentLine(p: Pt, o: Pt): Line;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  pointLineDistance(p: Pt, a: Pt, b: Pt): number;
  distance(p: Pt, q: Pt): number;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
};

const NAMES = ["A", "B", "X"] as const;
const FLAGS = ["showNames"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeTangents2Core: Core }>)["three-tangents-2"]
    .ThreeTangents2Core;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  const xMin = C.APPLET.margin;
  const xMax = C.APPLET.width - C.APPLET.margin;
  const yMin = C.APPLET.margin;
  const yMax = C.APPLET.height - C.APPLET.margin;
  if (typeof x !== "number" || !Number.isFinite(x) || x < xMin || x > xMax) {
    throw new Error(`${label}.x must be a finite number in ${xMin}..${xMax}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < yMin || y > yMax) {
    throw new Error(`${label}.y must be a finite number in ${yMin}..${yMax}`);
  }
  return { x, y };
}

/** Rebuild the page's state through the core's own start(), withPoint() and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...NAMES, ...FLAGS], label);
  let s = C.start();
  for (const name of NAMES) {
    s = C.withPoint(s, name, pointValue(C, source[name], `${label} ${name}`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of A, B, X and showNames may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(NAMES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of NAMES) {
    if (name in args) {
      s = C.withPoint(s, name, pointValue(C, args[name], `argument "${name}"`));
    }
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function parallelPair(g: Facts): "AB" | "AX" | "BX" | null {
  if (!g.W) return "AB";
  if (!g.E) return "AX";
  if (!g.F) return "BX";
  return null;
}

/** Signed ratio PU / UQ along line PQ: positive iff U lies strictly between P and Q. */
function signedRatio(C: Core, P: Pt, U: Pt, Q: Pt): { ratio: number; internal: boolean } {
  const len = C.distance(P, Q);
  if (len < 1e-12) return { ratio: NaN, internal: false };
  const ux = (Q.x - P.x) / len;
  const uy = (Q.y - P.y) / len;
  const pu = (U.x - P.x) * ux + (U.y - P.y) * uy;
  const uq = (Q.x - U.x) * ux + (Q.y - U.y) * uy;
  if (Math.abs(uq) < 1e-12) return { ratio: NaN, internal: false };
  return { ratio: pu / uq, internal: pu > 0 && uq > 0 };
}

/** Cosine of the angle between radius OP and tangent line [p0, p1] (0 when perpendicular). */
function tangentOrthoError(C: Core, O: Pt, P: Pt, line: Line): number {
  const r = C.distance(O, P);
  const dx = line[1].x - line[0].x;
  const dy = line[1].y - line[0].y;
  const d = Math.hypot(dx, dy);
  if (r < 1e-12 || d < 1e-12) return NaN;
  return Math.abs((P.x - O.x) * dx + (P.y - O.y) * dy) / (r * d);
}

/** Central arcs (in degrees) between A, B, X around circle center O, summing to 360°. */
function centralArcs(O: Pt, A: Pt, B: Pt, X: Pt) {
  const pts: Array<{ name: PointName; ang: number }> = ([
    { name: "A", ang: Math.atan2(A.y - O.y, A.x - O.x) },
    { name: "B", ang: Math.atan2(B.y - O.y, B.x - O.x) },
    { name: "X", ang: Math.atan2(X.y - O.y, X.x - O.x) },
  ] as Array<{ name: PointName; ang: number }>).sort((u, v) => u.ang - v.ang);

  const spans = [0, 1, 2].map((i) => {
    const u = pts[i];
    const v = pts[(i + 1) % 3];
    let diff = v.ang - u.ang;
    if (diff < 0) diff += 2 * Math.PI;
    const deg = (diff * 180) / Math.PI;
    return { between: `${u.name}${v.name}`, deg: r6(deg), rawDeg: deg };
  });

  const maxArcDeg = Math.max(...spans.map((a) => a.rawDeg));
  return {
    arcs: spans.map(({ between, deg }) => ({ between, deg })),
    maxArcDeg: r6(maxArcDeg),
  };
}

/** The whole picture from one compute(); null fields appear when A, B, X are collinear. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const pp = g.valid ? parallelPair(g) : null;
  let note: string;
  if (!g.valid) {
    note = "Points A, B, and X are collinear, so they do not define a circle or tangent triangle EFW.";
  } else if (g.role === "incircle") {
    note =
      "Incircle configuration: all three arcs between A, B, X are under 180°, so the circle is the incircle of triangle EFW and AF, BE, WX meet at its Gergonne point G.";
  } else if (g.role === "parallel") {
    note =
      `See-Saw limit: tangents at ${pp} are parallel, sending one vertex of EFW to infinity; the line through the remaining touchpoint parallel to those tangents still passes through G.`;
  } else {
    note =
      "Excircle configuration: A, B, and X lie on one semicircle, so the circle is an excircle of triangle EFW and AF, BE, WX still meet at the external Gergonne point G.";
  }

  return {
    points: { A: pt(g.A), B: pt(g.B), X: pt(g.X) },
    valid: g.valid,
    role: g.role,
    circle: circle(g.circle),
    vertices: { E: pt(g.E), F: pt(g.F), W: pt(g.W) },
    concurrencyPoint: pt(g.G),
    parallelPair: pp,
    concurrencyError: optNum(g.concurrencyError),
    shown: { showNames: s.showNames },
    note,
  };
}

/** Verify that AF, BE, and WX all pass through G (including the parallel-tangent See-Saw limit). */
function concurrencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.lines || !g.G) {
    return {
      found: false,
      role: g.role,
      note: "Points A, B, and X are collinear, so there is no circle, no tangents, and no concurrency point G.",
    };
  }

  const dAF = C.pointLineDistance(g.G, g.lines.AF[0], g.lines.AF[1]);
  const dBE = C.pointLineDistance(g.G, g.lines.BE[0], g.lines.BE[1]);
  const dWX = C.pointLineDistance(g.G, g.lines.WX[0], g.lines.WX[1]);
  const maxError = g.concurrencyError;
  const concurrent = Number.isFinite(maxError) && maxError < TOLERANCE;
  const pp = parallelPair(g);

  return {
    found: true,
    role: g.role,
    concurrencyPoint: pt(g.G),
    parallelPair: pp,
    seeSawLimit: g.role === "parallel",
    distancesFromG: {
      AF: optNum(dAF),
      BE: optNum(dBE),
      WX: optNum(dWX),
    },
    maxError: optNum(maxError),
    concurrent,
    tolerance: TOLERANCE,
    note:
      g.role === "parallel"
        ? `Tangents at ${pp} are parallel (the See-Saw Lemma): replacing the missing vertex by the parallel direction still makes AF, BE, and WX concurrent at G.`
        : "The three lines AF, BE, and WX meet at one point G, with perpendicular distance residuals from G to each line reported in board units.",
  };
}

/** Verify equal tangent segments (|EA|=|EX|, |FB|=|FX|, |WA|=|WB|) and the signed Ceva product = +1. */
function cevaCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      role: g.role,
      note: "Points A, B, and X are collinear, so there is no tangent triangle EFW.",
    };
  }

  const pairCheck = (V: Pt | null, P: Pt, Q: Pt, pName: string, qName: string) => {
    if (!V) return null;
    const d1 = C.distance(V, P);
    const d2 = C.distance(V, Q);
    const diff = Math.abs(d1 - d2);
    const scale = Math.max(1, d1, d2);
    return {
      [pName]: r6(d1),
      [qName]: r6(d2),
      diff: r6(diff),
      equal: diff <= TOLERANCE * scale,
    };
  };

  const atE = pairCheck(g.E, g.A, g.X, "EA", "EX");
  const atF = pairCheck(g.F, g.B, g.X, "FB", "FX");
  const atW = pairCheck(g.W, g.A, g.B, "WA", "WB");
  const allTangentsEqual = [atE, atF, atW].every((p) => p === null || p.equal);

  if (!g.E || !g.F || !g.W) {
    const pp = parallelPair(g);
    return {
      found: true,
      role: g.role,
      finiteTriangle: false,
      parallelPair: pp,
      tangentPairs: { E: atE, F: atF, W: atW },
      allTangentsEqual,
      cevaRatios: null,
      internalTouchpoints: null,
      signedProduct: null,
      productError: null,
      cevaHolds: false,
      tolerance: TOLERANCE,
      note:
        `Tangents at ${pp} are parallel, so one vertex of EFW is at infinity (the See-Saw limit). The finite tangent pairs still have equal length, and concurrency persists in the limit.`,
    };
  }

  const exXf = signedRatio(C, g.E, g.X, g.F);
  const fbBw = signedRatio(C, g.F, g.B, g.W);
  const waAe = signedRatio(C, g.W, g.A, g.E);
  const product = exXf.ratio * fbBw.ratio * waAe.ratio;
  const productError = Math.abs(product - 1);
  const internalTouchpoints = [exXf.internal, fbBw.internal, waAe.internal].filter(Boolean).length;
  const cevaHolds = Number.isFinite(product) && productError < TOLERANCE;

  return {
    found: true,
    role: g.role,
    finiteTriangle: true,
    parallelPair: null,
    tangentPairs: { E: atE, F: atF, W: atW },
    allTangentsEqual,
    cevaRatios: {
      EX_over_XF: optNum(exXf.ratio),
      FB_over_BW: optNum(fbBw.ratio),
      WA_over_AE: optNum(waAe.ratio),
    },
    internalTouchpoints,
    signedProduct: optNum(product),
    productError: optNum(productError),
    cevaHolds,
    tolerance: TOLERANCE,
    note:
      g.role === "incircle"
        ? "Incircle: all three touchpoints sit inside the sides of EFW (3 positive ratios), and equal tangents make (EX/XF)·(FB/BW)·(WA/AE) = +1, so Ceva's theorem guarantees concurrency at G."
        : "Excircle: one touchpoint sits inside a side (positive ratio) and two sit on side extensions (two negative ratios). The two minus signs cancel, so the signed Ceva product is still +1.",
  };
}

/** Inspect central arcs, incircle/excircle/parallel classification, tangency orthogonality, and G's position. */
function roleCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.circle || !g.tangents || !g.G) {
    return {
      found: false,
      role: g.role,
      note: "Points A, B, and X are collinear, so no circle or tangents exist.",
    };
  }

  const O = g.circle.center;
  const { arcs, maxArcDeg } = centralArcs(O, g.A, g.B, g.X);
  const gDistanceFromCenter = C.distance(O, g.G);
  const gInsideCircle = gDistanceFromCenter < g.circle.radius - TOLERANCE;

  const orthoA = tangentOrthoError(C, O, g.A, g.tangents.A);
  const orthoB = tangentOrthoError(C, O, g.B, g.tangents.B);
  const orthoX = tangentOrthoError(C, O, g.X, g.tangents.X);
  const allTangentsOrthogonal =
    Number.isFinite(orthoA) &&
    Number.isFinite(orthoB) &&
    Number.isFinite(orthoX) &&
    Math.max(orthoA, orthoB, orthoX) < TOLERANCE;

  const pp = parallelPair(g);

  return {
    found: true,
    role: g.role,
    parallelPair: pp,
    arcsDeg: arcs,
    maxArcDeg,
    allArcsUnder180: maxArcDeg < 180 - TOLERANCE,
    circle: circle(g.circle),
    gDistanceFromCenter: r6(gDistanceFromCenter),
    gInsideCircle,
    tangencyOrthoErrors: {
      A: optNum(orthoA),
      B: optNum(orthoB),
      X: optNum(orthoX),
    },
    allTangentsOrthogonal,
    tolerance: TOLERANCE,
    note:
      "The circle is the incircle of EFW iff all three central arcs between A, B, X are under 180°, an excircle iff one arc exceeds 180° (all three points on one semicircle), and the See-Saw parallel limit iff a chord is a diameter (an arc is 180°).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place A, B, X in the 400 by 300 viewBox (y down) and report their circumcircle, the tangent triangle vertices E = T_A ∩ T_X, F = T_B ∩ T_X, W = T_A ∩ T_B, the concurrency point G of AF, BE, WX, the configuration role (incircle, excircle, parallel, or degenerate), and concurrencyError. A, B, X are { x, y } inside 8..392 by 8..292; showNames is a boolean. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 140, "y": 120 }, "B": { "x": 260, "y": 120 }, "X": { "x": 200, "y": 240 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    concurrency_check: {
      describe:
        "Verify that lines AF, BE, and WX are concurrent at G (including the See-Saw limit when two tangents are parallel and one vertex moves to infinity), reporting the perpendicular distance from G to each line. Accepts the same A, B, X and showNames arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return concurrencyCheck(C, stateFromArgs(C, args));
      },
    },
    ceva_check: {
      describe:
        "Check the equal tangent-segment pairs (|EA|=|EX|, |FB|=|FX|, |WA|=|WB|) and compute the signed Ceva ratios EX/XF, FB/BW, WA/AE around triangle EFW, verifying that their signed product equals +1 for both incircle (3 internal touchpoints) and excircle (1 internal, 2 external touchpoints) configurations. Accepts the same A, B, X and showNames arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return cevaCheck(C, stateFromArgs(C, args));
      },
    },
    role_check: {
      describe:
        "Inspect the three central arcs between A, B, X around the circumcenter O, classify the circle as incircle, excircle, or See-Saw parallel limit, check tangency orthogonality (OA ⊥ T_A, OB ⊥ T_B, OX ⊥ T_X), and report whether G lies inside the circle. Accepts the same A, B, X and showNames arguments as picture.",
      args: '{ "A": { "x": 130, "y": 150 }, "B": { "x": 270, "y": 150 }, "X": { "x": 200, "y": 80 } }',
      run: (args) => {
        const C = core();
        return roleCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Tangents Theorem II state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Tangents Theorem II position");
  const opening = C.start();
  const openingPicture =
    NAMES.every((name) => s[name].x === opening[name].x && s[name].y === opening[name].y) &&
    s.showNames === opening.showNames;
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    concurrencyCheck: concurrencyCheck(C, s),
    cevaCheck: cevaCheck(C, s),
    roleCheck: roleCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved points A, B, X are rebuilt with the same core the page draws with; if A, B, and X lie on one line, no circle is formed and the checks report that nothing was found.",
  };
}
