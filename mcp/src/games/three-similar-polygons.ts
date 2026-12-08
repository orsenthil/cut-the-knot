/*
 * run_game_logic actions and saved-position reader for Three Similar Polygons.
 *
 * The real core is three-similar-polygons/three-similar-polygons-core.js
 * (global ThreeSimilarPolygonsCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 560 x 380 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: three collinear points A, B, C on a horizontal line and an
 * N-gon A X0 ... X_{N-3} B on base AB. Build a directly similar N-gon
 * B Y0 ... Y_{N-3} C on BC via f: (A, B) -> (B, C) and an oppositely similar
 * N-gon X0 Z0 ... Z_{N-3} Y0 on X0 Y0 via g: (A, B) -> (X0, Y0). Then Z0
 * always lies on line AB, f keeps both lines AB and X0 Y0 invariant while g
 * swaps them, and when lambda = (C - B)/(B - A) != 1 both f and g share the
 * common fixed point O = AB ∩ X0 Y0.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type BaseKey = "A" | "B" | "C";
type LineName = "AB" | "X0Y0";
type LineHit = { index: number; line: LineName };
type State = {
  n: number;
  A: Pt;
  B: Pt;
  C: Pt;
  X: Pt[];
  showNames: boolean;
};
type Facts = {
  n: number;
  A: Pt;
  B: Pt;
  C: Pt;
  X: Pt[];
  Y: Pt[] | null;
  Z: Pt[] | null;
  poly1: Pt[];
  poly2: Pt[] | null;
  poly3: Pt[] | null;
  abLen: number;
  bcLen: number;
  lambda: number | null;
  degenerate: boolean;
  hasX0Y0: boolean;
  homothetyCenter: Pt | null;
  z0LineErr: number | null;
  lineHits: LineHit[];
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MARGIN: number;
  MIN_N: number;
  MAX_N: number;
  DEFAULT_N: number;
  start(options?: { n?: number; showNames?: boolean }): State;
  withN(state: State, nextN: number): State;
  withBasePoint(state: State, key: BaseKey, pt: Pt): State;
  withXPoint(state: State, idx: number, pt: Pt): State;
  withShowNames(state: State, flag: boolean): State;
  compute(state: State): Facts;
  mapDirect(p1: Pt, p2: Pt, q1: Pt, q2: Pt, pt: Pt): Pt | null;
  mapOpposite(p1: Pt, p2: Pt, q1: Pt, q2: Pt, pt: Pt): Pt | null;
  pointLineDist(p: Pt, a: Pt, b: Pt): number;
};

const BASE_KEYS: readonly BaseKey[] = ["A", "B", "C"];
const STATE_FIELDS = ["n", "A", "B", "C", "X", "showNames"] as const;
const ARG_KEYS = ["n", "A", "B", "C", "X", "showNames"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeSimilarPolygonsCore: Core }>)["three-similar-polygons"]
    .ThreeSimilarPolygonsCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const pts = (arr: Pt[]): Pt[] => arr.map((p) => ({ x: r6(p.x), y: r6(p.y) }));
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const samePt = (a: Pt, b: Pt): boolean => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;

function readN(C: Core, value: unknown, label: string): number {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    !Number.isInteger(value) ||
    value < C.MIN_N ||
    value > C.MAX_N
  ) {
    throw new Error(`${label} must be an integer in ${C.MIN_N}..${C.MAX_N}`);
  }
  return value;
}

/** Points on the page's 560 x 380 board must stay inside the 14-unit margin. */
function readPoint(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const minX = C.MARGIN;
  const maxX = C.WIDTH - C.MARGIN;
  const minY = C.MARGIN;
  const maxY = C.HEIGHT - C.MARGIN;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < minX ||
    x > maxX ||
    y < minY ||
    y > maxY
  ) {
    throw new Error(`${label} must be {x,y} with x in ${minX}..${maxX} and y in ${minY}..${maxY}`);
  }
  return { x, y };
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

/** Rebuild the page's saved state through the core's own updaters, enforcing exact bounds and shared base y. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, STATE_FIELDS, label);
  const n = readN(C, source.n, `${label} n`);
  const A = readPoint(C, source.A, `${label} A`);
  const B = readPoint(C, source.B, `${label} B`);
  const Cpt = readPoint(C, source.C, `${label} C`);
  if (A.y !== B.y || B.y !== Cpt.y) {
    throw new Error(`${label} base points A, B, C must share the same y coordinate`);
  }
  if (!Array.isArray(source.X) || source.X.length !== n - 2) {
    throw new Error(`${label} X must be an array of ${n - 2} point(s) for n = ${n}`);
  }
  const X = source.X.map((p, i) => readPoint(C, p, `${label} X[${i}]`));
  if (typeof source.showNames !== "boolean") {
    throw new Error(`${label} showNames must be a boolean`);
  }
  let s = C.start({ n, showNames: source.showNames });
  s = C.withBasePoint(s, "A", A);
  s = C.withBasePoint(s, "B", B);
  s = C.withBasePoint(s, "C", Cpt);
  for (let i = 0; i < X.length; i++) {
    s = C.withXPoint(s, i, X[i]);
  }
  return s;
}

/** Tool arguments start from the opening configuration for n; any of A, B, C, X and showNames may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(ARG_KEYS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  const n = "n" in args ? readN(C, args.n, 'argument "n"') : C.DEFAULT_N;
  let showNames = false;
  if ("showNames" in args) {
    if (typeof args.showNames !== "boolean") throw new Error('argument "showNames" must be true or false');
    showNames = args.showNames;
  }
  let s = C.start({ n, showNames });

  let sharedY: number | null = null;
  const providedBase: Array<[BaseKey, Pt]> = [];
  for (const key of BASE_KEYS) {
    if (key in args) {
      const p = readPoint(C, args[key], `argument "${key}"`);
      if (sharedY !== null && p.y !== sharedY) {
        throw new Error("base points A, B, C must share the same y coordinate");
      }
      sharedY = p.y;
      providedBase.push([key, p]);
    }
  }
  for (const [key, p] of providedBase) {
    s = C.withBasePoint(s, key, p);
  }

  if ("X" in args) {
    if (!Array.isArray(args.X) || args.X.length !== n - 2) {
      throw new Error(`argument "X" must be an array of ${n - 2} point(s) for n = ${n}`);
    }
    for (let i = 0; i < args.X.length; i++) {
      s = C.withXPoint(s, i, readPoint(C, args.X[i], `argument "X[${i}]"`));
    }
  }
  return s;
}

/** Maximum edge-length discrepancy between a scaled copy and poly1. */
function maxScaledEdgeErr(poly1: Pt[], other: Pt[], scale: number): number {
  let maxErr = 0;
  const m = poly1.length;
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    const expected = scale * dist(poly1[i], poly1[j]);
    const actual = dist(other[i], other[j]);
    const err = Math.abs(actual - expected);
    if (err > maxErr) maxErr = err;
  }
  return maxErr;
}

/** The whole picture from one compute(); null means the derived polygons collapsed there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const x0y0Len = g.Y && g.Y[0] ? dist(g.X[0], g.Y[0]) : null;
  return {
    n: g.n,
    baseY: r6(g.A.y),
    base: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    X: pts(g.X),
    Y: g.Y ? pts(g.Y) : null,
    Z: g.Z ? pts(g.Z) : null,
    polygons: {
      poly1: pts(g.poly1),
      poly2: g.poly2 ? pts(g.poly2) : null,
      poly3: g.poly3 ? pts(g.poly3) : null,
    },
    abLen: r6(g.abLen),
    bcLen: r6(g.bcLen),
    x0y0Len: x0y0Len === null ? null : r6(x0y0Len),
    lambda: g.lambda === null ? null : r6(g.lambda),
    degenerate: g.degenerate,
    hasX0Y0: g.hasX0Y0,
    homothetyCenter: pt(g.homothetyCenter),
    z0LineErr: g.z0LineErr === null ? null : r6(g.z0LineErr),
    z0OnLineAB: g.z0LineErr === null ? null : g.z0LineErr < TOLERANCE,
    lineHits: g.lineHits.map((h) => ({ index: h.index, line: h.line })),
    showNames: s.showNames,
    note:
      "A, B, C lie on the horizontal line y = baseY. Poly1 = A X0 ... X_{N-3} B on AB, Poly2 = B Y0 ... Y_{N-3} C is directly similar on BC, and Poly3 = X0 Z0 ... Z_{N-3} Y0 is oppositely similar on X0 Y0. Z0 always lies on line AB.",
  };
}

/** Verify that Z0 lies on line AB and that both derived N-gons match poly1's edge ratios. */
function z0CollinearityCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.Y || !g.Z || !g.Z[0] || !g.poly2 || !g.poly3 || g.z0LineErr === null) {
    return {
      found: false,
      note: "Points A and B coincide, so the similar polygons and Z0 cannot be constructed.",
    };
  }
  const scaleYtoX = g.bcLen / g.abLen;
  const x0y0Len = dist(g.X[0], g.Y[0]);
  const scaleZtoX = x0y0Len / g.abLen;
  const maxEdgeErrY = maxScaledEdgeErr(g.poly1, g.poly2, scaleYtoX);
  const maxEdgeErrZ = maxScaledEdgeErr(g.poly1, g.poly3, scaleZtoX);
  const maxEdgeErr = Math.max(maxEdgeErrY, maxEdgeErrZ);
  return {
    found: true,
    n: g.n,
    baseY: r6(g.A.y),
    Z0: pt(g.Z[0]),
    z0LineErr: r6(g.z0LineErr),
    z0OnLineAB: g.z0LineErr < TOLERANCE,
    scaleYtoX: r6(scaleYtoX),
    scaleZtoX: r6(scaleZtoX),
    maxEdgeErr: r6(maxEdgeErr),
    similaritiesHold: maxEdgeErr < TOLERANCE,
    tolerance: TOLERANCE,
    note:
      "Under the opposite similarity g: (A, B) -> (X0, Y0), the imaginary parts of X0 and conj(X0 - A) cancel, so Z0 = g(X0) always lands on line AB while every edge of poly2 and poly3 scales proportionally to poly1.",
  };
}

/** Verify that f preserves lines AB and X0 Y0 while g swaps them, and inspect any vertex hits. */
function lineSwappingCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.hasX0Y0 || !g.Y || !g.Z || !g.Y[0] || !g.Z[0]) {
    return {
      found: false,
      note: g.degenerate
        ? "Points A and B coincide, so neither similarity map is defined."
        : "Points X0 and Y0 coincide, so line X0 Y0 is undefined.",
    };
  }
  const X0 = g.X[0];
  const Y0 = g.Y[0];
  const probeAB: Pt = { x: (g.A.x + g.B.x) / 2, y: g.A.y };
  const probeX0Y0: Pt = { x: (X0.x + Y0.x) / 2, y: (X0.y + Y0.y) / 2 };

  const fProbeAB = C.mapDirect(g.A, g.B, g.B, g.C, probeAB);
  const gProbeAB = C.mapOpposite(g.A, g.B, X0, Y0, probeAB);
  const fProbeX0Y0 = C.mapDirect(g.A, g.B, g.B, g.C, probeX0Y0);
  const gProbeX0Y0 = C.mapOpposite(g.A, g.B, X0, Y0, probeX0Y0);
  if (!fProbeAB || !gProbeAB || !fProbeX0Y0 || !gProbeX0Y0) {
    return {
      found: false,
      note: "A similarity map could not be evaluated because base AB has zero length.",
    };
  }

  const fABErr = C.pointLineDist(fProbeAB, g.A, g.B);
  const gABErr = C.pointLineDist(gProbeAB, X0, Y0);
  const fX0Y0Err = C.pointLineDist(fProbeX0Y0, X0, Y0);
  const gX0Y0Err = C.pointLineDist(gProbeX0Y0, g.A, g.B);
  const maxSwapErr = Math.max(fABErr, gABErr, fX0Y0Err, gX0Y0Err);

  const vertexHits = g.lineHits.map((hit) => {
    const i = hit.index;
    const xi = g.X[i];
    const yi = g.Y![i];
    const zi = g.Z![i];
    const onAB = hit.line === "AB";
    const xDist = onAB ? C.pointLineDist(xi, g.A, g.B) : C.pointLineDist(xi, X0, Y0);
    const yDist = onAB ? C.pointLineDist(yi, g.A, g.B) : C.pointLineDist(yi, X0, Y0);
    const zDist = onAB ? C.pointLineDist(zi, X0, Y0) : C.pointLineDist(zi, g.A, g.B);
    return {
      index: i,
      xLine: hit.line,
      yLine: hit.line,
      zLine: onAB ? ("X0Y0" as LineName) : ("AB" as LineName),
      X: pt(xi),
      Y: pt(yi),
      Z: pt(zi),
      xDistToLine: r6(xDist),
      yDistToSameLine: r6(yDist),
      zDistToOtherLine: r6(zDist),
    };
  });

  return {
    found: true,
    linesCoincide: C.pointLineDist(X0, g.A, g.B) < TOLERANCE,
    probeOnAB: {
      point: pt(probeAB),
      fImage: pt(fProbeAB),
      gImage: pt(gProbeAB),
      fOnABErr: r6(fABErr),
      gOnX0Y0Err: r6(gABErr),
    },
    probeOnX0Y0: {
      point: pt(probeX0Y0),
      fImage: pt(fProbeX0Y0),
      gImage: pt(gProbeX0Y0),
      fOnX0Y0Err: r6(fX0Y0Err),
      gOnABErr: r6(gX0Y0Err),
    },
    maxSwapErr: r6(maxSwapErr),
    tolerance: TOLERANCE,
    mapsSwapLines: maxSwapErr < TOLERANCE,
    vertexHits,
    note:
      "The direct similarity f keeps line AB on AB and line X0 Y0 on X0 Y0, while the opposite similarity g maps AB onto X0 Y0 and X0 Y0 onto AB. Any Xi (i > 0) placed on one line sends Yi to the same line and Zi to the other.",
  };
}

/** Verify the common fixed point O = AB ∩ X0 Y0 of both f and g (when lambda != 1). */
function commonFixedPointCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.Y || !g.Y[0] || g.lambda === null) {
    return {
      found: false,
      parallel: false,
      note: "Points A and B coincide, so the similarity maps and their fixed point are undefined.",
    };
  }
  if (Math.abs(g.lambda - 1) < TOLERANCE) {
    return {
      found: false,
      parallel: true,
      lambda: r6(g.lambda),
      note:
        "B is the midpoint of AC (lambda = 1), so f is a pure translation parallel to AB, line X0 Y0 is parallel to AB, and neither f nor g has a finite fixed point.",
    };
  }

  const O: Pt =
    g.homothetyCenter ?? { x: (g.B.x - g.lambda * g.A.x) / (1 - g.lambda), y: g.A.y };
  const fO = C.mapDirect(g.A, g.B, g.B, g.C, O);
  const gO = C.mapOpposite(g.A, g.B, g.X[0], g.Y[0], O);
  if (!fO || !gO) {
    return {
      found: false,
      parallel: false,
      note: "A similarity map could not be evaluated because base AB has zero length.",
    };
  }
  const fFixedErr = dist(fO, O);
  const gFixedErr = dist(gO, O);
  const onABErr = C.pointLineDist(O, g.A, g.B);
  const onX0Y0Err = g.hasX0Y0 ? C.pointLineDist(O, g.X[0], g.Y[0]) : dist(O, g.X[0]);

  return {
    found: true,
    parallel: false,
    lambda: r6(g.lambda),
    fixedPoint: pt(O),
    fromLineIntersection: g.homothetyCenter !== null,
    fFixedErr: r6(fFixedErr),
    gFixedErr: r6(gFixedErr),
    onABErr: r6(onABErr),
    onX0Y0Err: r6(onX0Y0Err),
    tolerance: TOLERANCE,
    fixedByBoth: fFixedErr < TOLERANCE && gFixedErr < TOLERANCE,
    note:
      "When lambda = (C - B)/(B - A) != 1, O = (B - lambda*A)/(1 - lambda) = AB ∩ X0 Y0 is the homothety center of f and is simultaneously fixed by the opposite similarity g (f(O) = g(O) = O).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the three similar N-gons in the 560 by 380 viewBox (y down): poly1 = A X0 ... X_{N-3} B on AB, directly similar poly2 = B Y0 ... Y_{N-3} C on BC, and oppositely similar poly3 = X0 Z0 ... Z_{N-3} Y0 on X0 Y0. Accepts optional n (integer 3..20), base points A, B, C ({x,y} inside 14..546 by 14..366 sharing the same y), X (array of n-2 points {x,y}), and showNames (boolean). Anything omitted uses the opening figure for n.",
      args: '{ "n": 4, "showNames": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    z0_collinearity: {
      describe:
        "Verify with the real core that corner Z0 of the oppositely similar polygon always lies on line AB and that every edge of poly2 and poly3 matches the similarity ratios to poly1. Accepts the same optional n, A, B, C, X and showNames as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return z0CollinearityCheck(C, stateFromArgs(C, args));
      },
    },
    line_swapping: {
      describe:
        "Verify that the direct similarity f preserves both lines AB and X0 Y0 while the opposite similarity g swaps AB <-> X0 Y0, and report any vertices Xi (i > 0) near either line together with where Yi and Zi land. Accepts the same optional n, A, B, C, X and showNames as picture.",
      args: '{ "n": 4, "X": [{ "x": 163, "y": 217.428571 }, { "x": 163, "y": 326 }] }',
      run: (args) => {
        const C = core();
        return lineSwappingCheck(C, stateFromArgs(C, args));
      },
    },
    common_fixed_point: {
      describe:
        "Compute the homothety center O = AB ∩ X0 Y0 with the real core and verify that O is a common fixed point of both f and g (f(O) = g(O) = O), or report the parallel translation case when B is the midpoint of AC (lambda = 1). Accepts the same optional n, A, B, C, X and showNames as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return commonFixedPointCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Similar Polygons state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Similar Polygons position");
  const opening = C.start();
  const openingPicture =
    s.n === opening.n &&
    s.showNames === opening.showNames &&
    samePt(s.A, opening.A) &&
    samePt(s.B, opening.B) &&
    samePt(s.C, opening.C) &&
    s.X.length === opening.X.length &&
    s.X.every((p, i) => samePt(p, opening.X[i]));
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    z0CollinearityCheck: z0CollinearityCheck(C, s),
    lineSwappingCheck: lineSwappingCheck(C, s),
    commonFixedPointCheck: commonFixedPointCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved polygon A X0 ... X_{N-3} B and base point C are rebuilt with the same core the page draws with; Z0 always lies on line AB, f preserves lines AB and X0 Y0 while g swaps them, and when lambda != 1 both maps share the fixed point O = AB ∩ X0 Y0.",
  };
}
