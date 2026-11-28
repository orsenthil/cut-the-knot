/*
 * run_game_logic actions and saved-position reader for One Third Napoleon.
 *
 * The real core is one-third-napoleon/one-third-napoleon-core.js, copied into
 * src/generated/cores/ at build time. It reproduces Bogomolny's OneThirdNapoleon
 * Compute(): divide each side of ABC in the ratios 1:2 and 2:1, take the
 * middle third as the base of a small equilateral triangle, and rotate one
 * third-point about the other by +60 degrees to get its tip. Those three tips
 * are the centroids of full-size equilateral triangles on the whole sides, so
 * they are the vertices of Napoleon's triangle; erecting them the other way
 * gives the inward Napoleon triangle. All coordinates are in the applet's
 * 400 x 250 board, y down. See _shared.ts for the module shape.
 *
 * This is the OneThirdNapoleon applet (middle thirds, tips drawn), not the
 * tessellation (NapTess), polygon, generalised, hinged or Bollobas Napoleon
 * applets, which build on the whole sides or use different constructions.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Flags = { names: boolean; premise: boolean; statement: boolean; hint: boolean };
type State = { points: Point[]; show: Flags; explored: boolean };
type Geometry = {
  points: Point[]; up: Point[]; down: Point[]; tips: Point[]; inwardTips: Point[];
  centre: Point; signedArea: number; area: number; degenerate: boolean;
};
type SavedPosition = {
  A: Point; B: Point; C: Point;
  K: Point; L: Point; P: Point; Q: Point; M: Point; N: Point;
  tips: Point[]; options: Flags;
};
type Core = {
  WIDTH: number; HEIGHT: number; UP_COEF: number; DOWN_COEF: number; ANGLE: number;
  CORNER: { A: number; B: number; C: number };
  start(options?: Partial<State>): State;
  rotate(p: Point, q: Point, angle: number, dir: number): Point;
  midpoint3(p: Point, q: Point, r: Point): Point;
  geometry(s: State): Geometry;
  distance(p: Point, q: Point): number;
  describe(s: State, g?: Geometry): string;
  position(s: State, g?: Geometry): SavedPosition;
};

const core = (): Core => cores["one-third-napoleon"].OneThirdNapoleonCore as unknown as Core;

/* The core is exact up to floating point; only the numbers we print are rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const pts = (v: (Point | null | undefined)[]): (Point | null)[] => v.map(pt);
const agree = (a: Point, b: Point, tol = 1e-6): boolean =>
  Number.isFinite(a.x) && Number.isFinite(a.y) && Number.isFinite(b.x) && Number.isFinite(b.y) &&
  Math.abs(a.x - b.x) < tol && Math.abs(a.y - b.y) < tol;
const spread = (xs: number[]): number => Math.max(...xs) - Math.min(...xs);
const sideLengths = (v: Point[]): number[] => [
  Math.hypot(v[0].x - v[1].x, v[0].y - v[1].y),
  Math.hypot(v[1].x - v[2].x, v[1].y - v[2].y),
  Math.hypot(v[2].x - v[0].x, v[2].y - v[0].y),
];

/** Accept both the page's saved { x, y } and short [x, y] JSON. */
function readPoint(raw: unknown, label: string, fallback?: Point): Point {
  if (raw === undefined || raw === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${label}"`);
  }
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${label}" must be [x, y] or {x, y}`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (typeof raw === "object") {
    const o = raw as Json;
    if (o.x === undefined || o.x === null || o.y === undefined || o.y === null) {
      throw new Error(`argument "${label}" must have numeric x and y`);
    }
    [x, y] = [Number(o.x), Number(o.y)];
  } else {
    throw new Error(`argument "${label}" must be [x, y] or {x, y}, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`argument "${label}" is not a finite point`);
  return { x, y };
}

type Corners = { A: Point; B: Point; C: Point };

/** Omitted corners fall back to the applet's own opening triangle. */
function readCorners(C: Core, args: Json): Corners {
  const base = C.start().points;
  return {
    A: readPoint(args.A, "A", base[0]),
    B: readPoint(args.B, "B", base[1]),
    C: readPoint(args.C, "C", base[2]),
  };
}

/** The four applet checkboxes, optionally supplied as "options" or "show". */
function readFlags(C: Core, args: Json): Flags {
  const base = C.start().show;
  const raw = (args.options !== undefined && args.options !== null && typeof args.options === "object"
    ? args.options : args.show) as Json | undefined;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...base };
  const out = { ...base };
  for (const key of Object.keys(base) as (keyof Flags)[]) {
    const value = raw[key];
    if (value !== undefined && value !== null) {
      if (typeof value !== "boolean") throw new Error(`argument "options.${key}" must be true or false`);
      out[key] = value;
    }
  }
  return out;
}

type CentroidCheck = {
  side: string; tipName: string; apex: Point; centroid: Point; tip: Point; error: number;
};
type TipTriangle = {
  tips: (Point | null)[]; sides: number[]; squaredSides: number[]; spread: number; equilateral: boolean;
};
type Analysis = {
  corners: Corners; s: State; g: Geometry; sentence: string;
  sidePoints: { AB: { K: Point; L: Point }; BC: { P: Point; Q: Point }; CA: { M: Point; N: Point } };
  centroids: CentroidCheck[];
  plus: TipTriangle; minus: TipTriangle;
  triangleSides: { a: number; b: number; c: number }; signedArea: number; area: number;
  formula: { base: number; term: number; outwardSquared: number; inwardSquared: number };
  outwardDir: 1 | -1;
  outward: TipTriangle; inward: TipTriangle;
  outwardArea: number; inwardArea: number; areaDifference: number;
};

/** Everything the core can measure about one diagram. */
function analyse(C: Core, corners: Corners, flags: Flags): Analysis {
  const s = C.start({ points: [corners.A, corners.B, corners.C], show: flags });
  const g = C.geometry(s);
  const tipNames = ["A'", "B'", "C'"];          // tips[0] on BC, tips[1] on CA, tips[2] on AB
  const sideNames = ["AB", "BC", "CA"];
  const centroids: CentroidCheck[] = [0, 1, 2].map((i) => {
    const p = g.points[i], q = g.points[(i + 1) % 3];
    /* -60 degrees gives the full equilateral triangle whose centroid is the
     * +60 middle-third tip: R60 + R-60 = I makes the two expressions equal. */
    const apex = C.rotate(p, q, C.ANGLE, -1);
    const centroid = C.midpoint3(p, q, apex);
    const tip = g.tips[(i + 2) % 3];
    return {
      side: sideNames[i], tipName: tipNames[(i + 2) % 3],
      apex: pt(apex)!, centroid: pt(centroid)!, tip: pt(tip)!,
      error: r6(C.distance(centroid, tip)),
    };
  });
  const triangle = (v: Point[]): TipTriangle => {
    const sides = sideLengths(v);
    return {
      tips: pts(v), sides: sides.map(r6), squaredSides: sides.map((d) => r6(d * d)),
      spread: r6(spread(sides)), equilateral: spread(sides) < 1e-7,
    };
  };
  const plus = triangle(g.tips);
  const minus = triangle(g.inwardTips);
  const a = C.distance(g.points[1], g.points[2]);
  const b = C.distance(g.points[2], g.points[0]);
  const c = C.distance(g.points[0], g.points[1]);
  const area = g.area;
  const base = (a * a + b * b + c * c) / 6;
  const term = (2 * Math.sqrt(3) / 3) * area;
  const outwardSquared = base + term, inwardSquared = base - term;
  /* The core always uses dir=+1 for g.tips; whether that is the outward or
   * inward set depends on the winding (the sign of the core's signedArea). */
  const outwardDir: 1 | -1 =
    Math.abs(plus.squaredSides[0] - outwardSquared) <= Math.abs(plus.squaredSides[0] - inwardSquared)
      ? 1 : -1;
  const outward = outwardDir === 1 ? plus : minus;
  const inward = outwardDir === 1 ? minus : plus;
  const outwardArea = (Math.sqrt(3) / 4) * outwardSquared;
  const inwardArea = (Math.sqrt(3) / 4) * inwardSquared;
  return {
    corners, s, g, sentence: C.describe(s, g),
    sidePoints: {
      AB: { K: pt(g.down[0])!, L: pt(g.up[0])! },
      BC: { P: pt(g.down[1])!, Q: pt(g.up[1])! },
      CA: { M: pt(g.down[2])!, N: pt(g.up[2])! },
    },
    centroids, plus, minus,
    triangleSides: { a: r6(a), b: r6(b), c: r6(c) },
    signedArea: r6(g.signedArea), area: r6(area),
    formula: { base: r6(base), term: r6(term), outwardSquared: r6(outwardSquared), inwardSquared: r6(inwardSquared) },
    outwardDir, outward, inward,
    outwardArea: r6(outwardArea), inwardArea: r6(inwardArea), areaDifference: r6(outwardArea - inwardArea),
  };
}

const START_ARGS = '{ "A": {"x":294,"y":170}, "B": {"x":110,"y":170}, "C": {"x":200,"y":40} }';

export function actions(): GameActions {
  return {
    middle_third_tips: {
      describe:
        "For a triangle ABC (corners as {x,y} or [x,y] in the applet's 400x250 board, y down; omit any to keep the opening triangle), divide each side into thirds and erect equilateral triangles on the middle thirds using the core's +60-degree rotation. Reports the six third-points K,L / P,Q / M,N, the three tips A',B',C' (on BC, CA, AB), that each tip is the centroid of a full equilateral triangle on the whole side, and the measured sides and spread of the tip triangle. This is the OneThirdNapoleon applet — middle thirds and tips — not the whole-side Napoleon applets that draw the centres.",
      args: START_ARGS,
      run: (args) => {
        const C = core();
        const a = analyse(C, readCorners(C, args), readFlags(C, args));
        if (a.g.degenerate) {
          throw new Error("A, B and C must form a non-degenerate triangle; there is no tip triangle on a straight line");
        }
        return {
          board: { width: C.WIDTH, height: C.HEIGHT },
          corners: { A: pt(a.corners.A), B: pt(a.corners.B), C: pt(a.corners.C) },
          thirdPoints: a.sidePoints,
          tips: a.plus,
          fullSideCentroids: a.centroids,
          triangleSides: a.triangleSides,
          status: a.sentence,
          note:
            `Each tip matches the centroid of the equilateral triangle on the whole opposite side to within ${r6(Math.max(...a.centroids.map((c) => c.error)))} board units, because a 60-degree turn R satisfies R + R⁻¹ = I. ` +
            `The three tips therefore form Napoleon's triangle: sides ${a.plus.sides.join(", ")} with spread ${a.plus.spread}. ` +
            "This port builds on the middle thirds and draws the tips, unlike the whole-side Napoleon applets; there is no win or loss, so the tracker records only exploration.",
        };
      },
    },

    outward_inward_areas: {
      describe:
        "For the same triangle, compare the tip triangles made with +60 and -60 degree rotations: both are equilateral, their squared sides are (a²+b²+c²)/6 ± (2√3/3)S (plus for outward, minus for inward), so their areas (√3/4)·side² differ by exactly S, the area of ABC. Reports a,b,c, S, both predicted and measured squared sides and areas, and which core rotation direction is outward — the sign of the core's signedArea decides it, so reversing the winding of ABC swaps the roles although the angle never changes. This is the OneThirdNapoleon middle-thirds applet, not the whole-side Napoleon applets.",
      args: START_ARGS,
      run: (args) => {
        const C = core();
        const a = analyse(C, readCorners(C, args), readFlags(C, args));
        if (a.g.degenerate) {
          throw new Error("A, B and C must form a non-degenerate triangle; the area identity needs a real base");
        }
        return {
          triangleSides: a.triangleSides,
          signedArea: a.signedArea,
          area: a.area,
          formula: a.formula,
          measuredSquaredSides: { dirPlus: a.plus.squaredSides[0], dirMinus: a.minus.squaredSides[0] },
          equilateral: { dirPlus: a.plus.equilateral, dirMinus: a.minus.equilateral },
          outwardDir: a.outwardDir === 1 ? "+60" : "-60",
          outward: { squaredSide: a.outward.squaredSides[0], area: a.outwardArea },
          inward: { squaredSide: a.inward.squaredSides[0], area: a.inwardArea },
          areaDifference: a.areaDifference,
          status: a.sentence,
          note:
            `With signedArea ${a.signedArea} (y down), the core's dir=+1 tips are the ${a.outwardDir === 1 ? "outward" : "inward"} set; a reversed winding would swap them. ` +
            `The measured squared sides are ${a.plus.squaredSides[0]} and ${a.minus.squaredSides[0]} against predictions ${a.formula.outwardSquared} and ${a.formula.inwardSquared}. ` +
            `The two equilateral areas are ${a.outwardArea} and ${a.inwardArea}, differing by ${a.areaDifference} — the area ${a.area} of ABC (the sign of the half-plane, not the angle, decides which is larger).`,
        };
      },
    },
  };
}

/* Reading a saved position must never throw on a damaged or older record. */
const savedPoint = (raw: unknown, fallback: Point): Point => {
  try { return readPoint(raw, "saved point", fallback); } catch { return { ...fallback }; }
};
const savedPoints = (raw: unknown, fallback: Point[]): Point[] =>
  Array.isArray(raw) && raw.length === fallback.length
    ? raw.map((v, i) => savedPoint(v, fallback[i]))
    : fallback.map((p) => ({ ...p }));
const savedBool = (raw: unknown, fallback: boolean): boolean =>
  typeof raw === "boolean" ? raw : fallback;

/** Echo the fields Track.state saved, plus a fresh core reading of the picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported One Third Napoleon state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved One Third Napoleon position must be an object");
  }
  const C = core();
  const base = C.start();
  const corners: Corners = {
    A: savedPoint(state.A, base.points[0]),
    B: savedPoint(state.B, base.points[1]),
    C: savedPoint(state.C, base.points[2]),
  };
  const rawOpts = state.options && typeof state.options === "object" && !Array.isArray(state.options)
    ? state.options as Json : {};
  const flags: Flags = {
    names: savedBool(rawOpts.names, base.show.names),
    premise: savedBool(rawOpts.premise, base.show.premise),
    statement: savedBool(rawOpts.statement, base.show.statement),
    hint: savedBool(rawOpts.hint, base.show.hint),
  };
  const a = analyse(C, corners, flags);
  const recomputed = C.position(a.s, a.g);
  const savedTips = savedPoints(state.tips, recomputed.tips);
  const savedFields = {
    A: agree(corners.A, recomputed.A), B: agree(corners.B, recomputed.B), C: agree(corners.C, recomputed.C),
    K: agree(savedPoint(state.K, recomputed.K), recomputed.K),
    L: agree(savedPoint(state.L, recomputed.L), recomputed.L),
    P: agree(savedPoint(state.P, recomputed.P), recomputed.P),
    Q: agree(savedPoint(state.Q, recomputed.Q), recomputed.Q),
    M: agree(savedPoint(state.M, recomputed.M), recomputed.M),
    N: agree(savedPoint(state.N, recomputed.N), recomputed.N),
    tips: savedTips.every((p, i) => agree(p, recomputed.tips[i])),
    options: (Object.keys(flags) as (keyof Flags)[]).every((k) => rawOpts[k] === flags[k]),
  };
  const readable =
    state.A !== undefined && state.A !== null &&
    state.B !== undefined && state.B !== null &&
    state.C !== undefined && state.C !== null &&
    Array.isArray(state.tips) && state.tips.length === 3 &&
    typeof rawOpts.names === "boolean" && typeof rawOpts.hint === "boolean";
  return {
    ...state,
    stateVersion,
    saved: {
      corners: { A: pt(corners.A), B: pt(corners.B), C: pt(corners.C) },
      thirdPoints: { K: pt(savedPoint(state.K, recomputed.K)), L: pt(savedPoint(state.L, recomputed.L)),
        P: pt(savedPoint(state.P, recomputed.P)), Q: pt(savedPoint(state.Q, recomputed.Q)),
        M: pt(savedPoint(state.M, recomputed.M)), N: pt(savedPoint(state.N, recomputed.N)) },
      tips: savedTips.map(pt), options: { ...flags },
    },
    page: { slug: "one-third-napoleon", applet: "OneThirdNapoleon", kind: "demo" },
    corners: { A: pt(corners.A), B: pt(corners.B), C: pt(corners.C) },
    options: { ...a.s.show },
    degenerate: a.g.degenerate,
    savedFields,
    savedReadable: readable,
    core: {
      board: { width: C.WIDTH, height: C.HEIGHT },
      thirdPoints: a.sidePoints,
      tips: a.plus, inwardTips: a.minus,
      fullSideCentroids: a.centroids,
      signedArea: a.signedArea, area: a.area,
      triangleSides: a.triangleSides, formula: a.formula,
      outwardDir: a.outwardDir === 1 ? "+60" : "-60",
      outwardArea: a.outwardArea, inwardArea: a.inwardArea, areaDifference: a.areaDifference,
    },
    status: a.sentence,
    note:
      "Track.state saves the three corners, the six third-points K,L / P,Q / M,N, the outward tips and the four checkbox options. " +
      "The reading rebuilds the same diagram with the page's own core: the tips are the centroids of full equilateral triangles on the whole sides, so they form Napoleon's triangle, and the outward and inward versions differ in area by exactly the area of ABC. " +
      "This is the OneThirdNapoleon middle-thirds applet, not the whole-side Napoleon applets; it is a demonstration with no win or loss, so the tracker records only exploration.",
  };
}
