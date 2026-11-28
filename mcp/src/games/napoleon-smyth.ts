/*
 * run_game_logic actions and saved-position reader for Napoleon Smyth.
 *
 * This is Alexander Bogomolny's original "Napoleon's Theorem via Two
 * Rotations" applet (NapoleonSmyth): erect equilateral triangles on the sides
 * of any triangle, join their centres A', B', C', and watch Smyth's proof turn
 * two of those joining segments by 30 degrees in opposite directions. With
 * kappa = sqrt(3)/3 the rotated segments PQ and RS are parallel to CC'' and
 * each is kappa * CC'', while rotation preserves length, so A'C' = B'C' and
 * the centre triangle is equilateral.
 *
 * Every number below is measured by the game's real core
 * (napoleon-smyth/napoleon-smyth-core.js), copied into src/generated/cores/ at
 * build time. Coordinates are the page's 640 x 460 SVG viewBox units, y down.
 * This is NOT the napoleon-polygons, general-napoleon or hinged-napoleon
 * applets. See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Measures = {
  sides: number[]; centerRatios: number[]; ratios: number[]; lines: number[]; parallels: number[];
  RS: number; PQ: number; CC: number; kappaCC: number; lengthErrors: number[];
  rotatedErrors: number[]; angleDeg: number;
};
type Claims = {
  centreEquilateral: boolean; vertexToCenter: boolean; ratios: boolean; collinear: boolean;
  parallel: boolean; kappaLength: boolean; rotationLength: boolean; showLabels: boolean;
  fullProof: boolean;
};
type Geometry = {
  A: Point; B: Point; C: Point; V: Point[]; Napoleons: Point[]; Centers: Point[];
  P: Point; Q: Point; R: Point; S: Point; C2: Point; centre: Point;
  orientation: number; showSegments: boolean; showLabels: boolean; measures: Measures;
  claims: Claims; kappa: number;
};
type Core = {
  KAPPA: number; LABEL_ANGLE: number;
  LIMITS: { angle: { min: number; max: number; initial: number; step: number } };
  dist: (p: Point, q: Point) => number;
  compute: (a: Point, b: Point, c: Point, angleDeg: number, orientation?: number) => Geometry | null;
  describe: (state: Json) => string;
};
const core = (): Core => cores["napoleon-smyth"].NapoleonSmythCore as unknown as Core;

const IDENTITY =
  "This is the original NapoleonSmyth applet, 'Napoleon's Theorem via Two Rotations' — the 0..30 degree Turn scrollbar and the P, Q, R, S labels at 30 degrees. It is not the napoleon-polygons (Petr-Douglas-Neumann), general-napoleon or hinged-napoleon applets.";

/* A fixed scalene triangle in the board, so example arguments are repeatable
   (the page's Reset would pick three random points). */
const OPENING: Point[] = [{ x: 120, y: 80 }, { x: 300, y: 70 }, { x: 210, y: 230 }];

const round = (v: number, digits = 4): number | null =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const n4 = (v: number): number | null => round(v, 4);
const n6 = (v: number): number | null => round(v, 6);
const precise = (v: number): number | null => (Number.isFinite(v) ? Number(v.toPrecision(3)) : null);
const pt = (p: Point): { x: number | null; y: number | null } => ({ x: n4(p.x), y: n4(p.y) });
const dist = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
const spread = (xs: number[]): number => (xs.length ? Math.max(...xs) - Math.min(...xs) : Infinity);

/** A corner as the page saves it ({x, y}) or as a short [x, y]. */
function readPoint(v: unknown, where: string): Point {
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${where} must be [x, y]`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (v && typeof v === "object") {
    const o = v as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`${where} must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${where} needs two finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

function readTriangle(v: unknown, where: string): [Point, Point, Point] {
  if (!Array.isArray(v) || v.length !== 3) throw new Error(`${where} must be three points [A, B, C]`);
  return [readPoint(v[0], `${where}[0]`), readPoint(v[1], `${where}[1]`), readPoint(v[2], `${where}[2]`)];
}

/** The applet's scrollbar only reaches 0..30 degrees. */
function readAngle(v: unknown, where: string, C: Core): number {
  const n = num({ [where]: v }, where, 30);
  if (!Number.isInteger(n) || n < C.LIMITS.angle.min || n > C.LIMITS.angle.max) {
    throw new Error(`${where} must be an integer from ${C.LIMITS.angle.min} to ${C.LIMITS.angle.max}`);
  }
  return n;
}

function readOrientation(v: unknown): number {
  if (v === undefined || v === null) return 1;
  const n = Number(v);
  if (n !== 1 && n !== -1) throw new Error('argument "orientation" must be 1 (outward) or -1 (inward)');
  return n;
}

/** The exact fields Track.state saves on this page, validated. */
function readSaved(v: unknown, where: string, C: Core) {
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new Error(`${where} must be the position object Track.state saves`);
  }
  const o = v as Json;
  const [A, B, Cpt] = readTriangle([o.A, o.B, o.C], `${where}.A/B/C`);
  const angle = readAngle(o.angle, `${where}.angle`, C);
  const optionalPoint = (key: string): Point | null => {
    const raw = o[key];
    if (raw === undefined || raw === null) return null;
    return readPoint(raw, `${where}.${key}`);
  };
  return {
    A, B, C: Cpt, angle,
    centres: Array.isArray(o.centres) && o.centres.length === 3
      ? readTriangle(o.centres, `${where}.centres`) : null,
    apexes: Array.isArray(o.apexes) && o.apexes.length === 3
      ? readTriangle(o.apexes, `${where}.apexes`) : null,
    P: optionalPoint("P"), Q: optionalPoint("Q"), R: optionalPoint("R"),
    S: optionalPoint("S"), C2: optionalPoint("C2"),
  };
}

/** Either a saved position or a fresh triangle built from the arguments. */
function geometryFromArgs(C: Core, args: Json) {
  if (args.state !== undefined && args.state !== null) {
    const s = readSaved(args.state, 'argument "state"', C);
    return { a: s.A, b: s.B, c: s.C, angle: s.angle, orientation: readOrientation(args.orientation) };
  }
  const [a, b, c] = args.vertices === undefined || args.vertices === null
    ? OPENING.map((p) => ({ ...p }))
    : readTriangle(args.vertices, 'argument "vertices"');
  return {
    a, b, c,
    angle: readAngle(args.angle, "argument angle", C),
    orientation: readOrientation(args.orientation),
  };
}

/** All the core's measurements of one picture, tidied only for printing. */
function reading(C: Core, g: Geometry) {
  const m = g.measures, cl = g.claims;
  const abcSides = [dist(g.A, g.B), dist(g.B, g.C), dist(g.C, g.A)];
  return {
    orientation: g.orientation,
    angleDeg: m.angleDeg,
    kappa: n6(C.KAPPA),
    abc: { sides: abcSides.map(n4), equilateral: spread(abcSides) <= 1e-6 * Math.max(1, ...abcSides) },
    centreTriangle: {
      vertices: g.Centers.map(pt),
      sides: m.sides.map(n4),
      spread: n6(spread(m.sides)),
      equilateral: cl.centreEquilateral,
    },
    kappaRatios: {
      vertexToCentre: m.centerRatios.map(n6),
      eightPageRatios: m.ratios.map(n6),
      allEqualToKappa: cl.vertexToCenter && cl.ratios,
    },
    twoRotations: {
      aboutB: { from: "A′C′", to: "PQ", endpoints: [pt(g.P), pt(g.Q)] },
      aboutA: { from: "B′C′", to: "RS", endpoints: [pt(g.R), pt(g.S)] },
      apexOnAB: pt(g.C2),
      segmentsDrawn: g.showSegments,
      labelsShown: g.showLabels,
    },
    lengths: {
      PQ: n4(m.PQ), RS: n4(m.RS), CC: n4(m.CC), kappaTimesCC: n4(m.kappaCC),
      PQequalsRS: Math.abs(m.PQ - m.RS) <= 1e-7 * Math.max(1, m.PQ),
      errorsVsKappaCC: m.lengthErrors.map(precise),
      kappaLengthHolds: cl.kappaLength,
    },
    parallelToCC2: { errors: m.parallels.map(precise), holds: cl.parallel },
    collinearWithSides: { distances: m.lines.map(n4), holds: cl.collinear },
    rotationPreservesLength: { errors: m.rotatedErrors.map(precise), holds: cl.rotationLength },
    fullProof: cl.fullProof,
  };
}

/** What the picture means at this angle, orientation and triangle shape. */
function interpret(C: Core, g: Geometry): string {
  const m = g.measures, cl = g.claims;
  if (g.orientation < 0 && spread(m.sides) <= 1e-6 * Math.max(...m.sides, 1)) {
    return "Inward degeneracy: with ABC equilateral the inward triangles put all three centres on the centroid, so the centre triangle collapses to a point. CC'' has zero length and the parallel/fullProof verdicts are undefined there — a degenerate case of the theorem, not a counterexample. The kappa and length relations still hold.";
  }
  if (!cl.parallel) {
    return `At ${m.angleDeg}° the two segments are only partway through the turn: PQ and RS already equal kappa·CC'' (and rotation has kept their lengths equal to A'C' and B'C'), but they are not yet parallel to CC'' (errors ${JSON.stringify(m.parallels.map(precise))}). That happens only at 30°.`;
  }
  return "Smyth's proof at 30°: turn B'C' about A into SR and A'C' about B into PQ. The eight page ratios are all kappa = sqrt(3)/3, so PQ || CC'' || RS and PQ = RS = kappa·CC''; rotation preserves length, so A'C' = B'C' and, at the other corners too, the centre triangle is equilateral.";
}

/** Compact version used by the inward/outward comparison action. */
function brief(g: Geometry) {
  const m = g.measures, cl = g.claims;
  return {
    orientation: g.orientation,
    centreSides: m.sides.map(n4),
    centreEquilateral: cl.centreEquilateral,
    centres: g.Centers.map(pt),
    kappaRatiosHold: cl.vertexToCenter && cl.ratios,
    PQ: n4(m.PQ), RS: n4(m.RS), CC: n4(m.CC), kappaTimesCC: n4(m.kappaCC),
    kappaLengthHolds: cl.kappaLength,
    parallelToCC2: cl.parallel,
    fullProof: cl.fullProof,
  };
}

export function actions(): GameActions {
  return {
    smyth_proof: {
      describe:
        "Run the real core's 30-degree two-rotation proof: erect equilateral triangles on the sides of a triangle, turn B'C' about A into RS and A'C' about B into PQ, and report the centre triangle, the eight kappa = sqrt(3)/3 ratios, PQ = RS = kappa·CC'', PQ || CC'' || RS, the length-preserving rotations and the full-proof verdict. At angles below 30° the lengths already agree but the parallel lines have not lined up. Give three corners as [x, y] or {x, y}, an integer angle from 0 to 30 (default 30), orientation 1 outward or -1 inward, or pass the saved `state`. " + IDENTITY,
      args: '{ "vertices": [[120, 80], [300, 70], [210, 230]], "angle": 30 }',
      run: (args) => {
        const C = core();
        const { a, b, c, angle, orientation } = geometryFromArgs(C, args);
        const g = C.compute(a, b, c, angle, orientation);
        if (!g) throw new Error("the three corners must be finite points");
        return {
          triangle: [pt(a), pt(b), pt(c)],
          ...reading(C, g),
          pageDescription: C.describe({ A: a, B: b, C: c, options: { angle }, explored: true }),
          note: IDENTITY + " " + interpret(C, g),
        };
      },
    },
    inward_degeneracy: {
      describe:
        "Check the page's 'all outwardly or all inwardly' claim with the real core: on a scalene triangle both orientations give an equilateral centre triangle with the same kappa relations, while on an exactly equilateral ABC the inward centres all land on the centroid and the centre triangle collapses to a point (CC'' is zero, so the parallel and full-proof verdicts are undefined). 'side' sets the equilateral triangle's side length (default 300). " + IDENTITY,
      args: '{ "side": 300 }',
      run: (args) => {
        const C = core();
        const side = num(args, "side", 300);
        if (!Number.isFinite(side) || side <= 0 || side > 1000) {
          throw new Error('argument "side" must be a positive number no greater than 1000');
        }
        const [a, b, c] = args.vertices === undefined || args.vertices === null
          ? OPENING.map((p) => ({ ...p }))
          : readTriangle(args.vertices, 'argument "vertices"');
        const gOut = C.compute(a, b, c, 30, 1);
        const gIn = C.compute(a, b, c, 30, -1);
        if (!gOut || !gIn) throw new Error("the three corners must be finite points");
        /* An exactly equilateral ABC with a horizontal base. */
        const h = side * Math.sqrt(3) / 2;
        const apex = { x: 320, y: 100 }, left = { x: 320 - side / 2, y: 100 + h },
          right = { x: 320 + side / 2, y: 100 + h };
        const eqOut = C.compute(apex, left, right, 30, 1);
        const eqIn = C.compute(apex, left, right, 30, -1);
        if (!eqOut || !eqIn) throw new Error("could not build the equilateral triangle");
        return {
          kappa: n6(C.KAPPA),
          scalene: { triangle: [pt(a), pt(b), pt(c)], outward: brief(gOut), inward: brief(gIn) },
          equilateralABC: { side: n4(side), outward: brief(eqOut), inward: brief(eqIn) },
          scaleneBothEquilateral: gOut.claims.centreEquilateral && gIn.claims.centreEquilateral,
          inwardEquilateralCollapses: spread(eqIn.measures.sides) <= 1e-6 * Math.max(1, side),
          note: IDENTITY + " " + interpret(C, eqIn),
        };
      },
    },
  };
}

/** The saved fields, echoed, plus the real core's reading of that same picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon Smyth state version ${stateVersion}`);
  const C = core();
  const s = readSaved(state, "saved state", C);
  const g = C.compute(s.A, s.B, s.C, s.angle);
  if (!g) throw new Error("saved state has invalid corners");
  const match = (a: Point | null, b: Point): number | null => (a ? n6(dist(a, b)) : null);
  const pairs = s.centres && s.apexes ? {
    centres: Math.max(...s.centres.map((p, i) => dist(p, g.Centers[i]))),
    apexes: Math.max(...s.apexes.map((p, i) => dist(p, g.Napoleons[i]))),
    P: match(s.P, g.P), Q: match(s.Q, g.Q), R: match(s.R, g.R),
    S: match(s.S, g.S), C2: match(s.C2, g.C2),
  } : null;
  return {
    ...state,
    stateVersion,
    core: {
      ...reading(C, g),
      pageDescription: C.describe({ A: s.A, B: s.B, C: s.C, options: { angle: s.angle }, explored: true }),
      savedPointsMatchCore: pairs,
      note: IDENTITY + " " + interpret(C, g) +
        (pairs ? ` The saved centres, apexes, P, Q, R, S and C'' match a fresh core computation to ${Math.max(...Object.values(pairs).map((v) => v ?? 0))} units.` : ""),
    },
  };
}
