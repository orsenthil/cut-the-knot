/*
 * run_game_logic actions and saved-position reader for Three Parallels in a Triangle.
 *
 * The real core is three-parallels-in-triangle/three-parallels-in-triangle-core.js
 * (global ThreeParallelsInTriangleCore), copied into src/generated/cores/ at
 * build time. Every number reported here comes from it, in board units of the
 * page's 400 x 250 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: on the side lines of triangle ABC (BC = a, AC = b, AB = c),
 * six points D, E, K, L, M, N are placed along the six side rays with
 *   BD = AE = c (D on ray BC, E on ray AC),
 *   AK = CL = b (K on ray AB, L on ray CB),
 *   CM = BN = a (M on ray CA, N on ray BA).
 * Whenever ABC is not equilateral, DE, KL, and MN are parallel; in Michel Cabart's
 * vector form, ab * ED = ac * LK = bc * NM = ab * AB + bc * BC + ca * CA.
 * Moreover, the incircle touchpoints Ta, Tb, Tc on BC, AC, AB are the exact
 * midpoints of (D, L), (E, M), and (K, N), and the three parallel lines are
 * perpendicular to the line OI joining the circumcenter O and incenter I.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showConstruction: boolean;
  showIncircle: boolean;
};
type State = {
  V: [Pt, Pt, Pt];
} & Flags;
type Pair = {
  a: Pt;
  b: Pt;
  names: [string, string];
  side: string;
  len: number;
  validLine: boolean;
  angleDeg: number | null;
};
type ConstructionCircle = {
  center: Pt;
  radius: number;
  pairIndex: number;
};
type Incircle = {
  center: Pt;
  radius: number;
  touch: [Pt, Pt, Pt];
};
type Computed = {
  A: Pt;
  B: Pt;
  C: Pt;
  sides: { a: number; b: number; c: number };
  valid: boolean;
  equilateral: boolean;
  points: { D: Pt; E: Pt; K: Pt; L: Pt; M: Pt; N: Pt } | null;
  pairs: Pair[];
  circles: ConstructionCircle[];
  extensions: [Pt, Pt][];
  incircle: Incircle | null;
  circumcenter: Pt | null;
  commonAngleDeg: number | null;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: keyof Flags, on: boolean): State;
  compute(state: State): Computed;
  placePoint(p1: Pt, p2: Pt, p3: Pt): Pt | null;
  foot(p: Pt, q: Pt, r: Pt): Pt | null;
  incenter(a: Pt, b: Pt, c: Pt): Pt | null;
  getIncircle(a: Pt, b: Pt, c: Pt): Incircle | null;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt | null;
  extraSegment(p: Pt | null, q: Pt, r: Pt): [Pt, Pt] | null;
  lineAngleDeg(p: Pt, q: Pt): number | null;
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  signedArea2(a: Pt, b: Pt, c: Pt): number;
};

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showConstruction", "showIncircle"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeParallelsInTriangleCore: Core }>)["three-parallels-in-triangle"]
    .ThreeParallelsInTriangleCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const vec = (from: Pt, to: Pt): Pt => ({ x: to.x - from.x, y: to.y - from.y });
const scale = (v: Pt, k: number): Pt => ({ x: v.x * k, y: v.y * k });

/** Smallest angle difference in degrees between two undirected line angles in [0, 180). */
function lineAngleDiffDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % 180;
  return d > 90 ? 180 - d : d;
}

/** Points on the page's 400 x 250 board must stay inside the 4-unit margin. */
function readPoint(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const minX = C.APPLET.margin;
  const maxX = C.APPLET.width - C.APPLET.margin;
  const minY = C.APPLET.margin;
  const maxY = C.APPLET.height - C.APPLET.margin;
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

/** Rebuild the page's saved state through the core's own updaters. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three points [A, B, C]`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    s = C.withPoint(s, CORNERS[i], readPoint(C, source.V[i], `${label} V[${i}] (${CORNERS[i]})`));
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of A, B, C and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(CORNERS as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of CORNERS) {
    if (name in args) s = C.withPoint(s, name, readPoint(C, args[name], `argument "${name}"`));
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
    showConstruction: s.showConstruction,
    showIncircle: s.showIncircle,
  };
}

/** The whole picture from one compute(); null fields appear where the triangle collapses. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    sides: { a: r6(g.sides.a), b: r6(g.sides.b), c: r6(g.sides.c) },
    valid: g.valid,
    equilateral: g.equilateral,
    points: g.points
      ? {
          D: pt(g.points.D),
          E: pt(g.points.E),
          K: pt(g.points.K),
          L: pt(g.points.L),
          M: pt(g.points.M),
          N: pt(g.points.N),
        }
      : null,
    pairs: g.pairs.map((p) => ({
      line: p.names.join(""),
      side: p.side,
      length: r6(p.len),
      validLine: p.validLine,
      angleDeg: p.angleDeg === null ? null : r6(p.angleDeg),
    })),
    commonAngleDeg: g.commonAngleDeg === null ? null : r6(g.commonAngleDeg),
    incircle: g.incircle
      ? {
          center: pt(g.incircle.center),
          radius: r6(g.incircle.radius),
          touch: {
            Ta: pt(g.incircle.touch[0]),
            Tb: pt(g.incircle.touch[1]),
            Tc: pt(g.incircle.touch[2]),
          },
        }
      : null,
    circumcenter: pt(g.circumcenter),
    extensionCount: g.extensions.length,
    shown: shownFlags(s),
    note:
      "Lay off each side length of triangle ABC along the other two side rays to get D, E, K, L, M, N. Whenever ABC is not equilateral, lines DE, KL, and MN are parallel and perpendicular to OI.",
  };
}

/** Verify parallelism of DE, KL, MN and Michel Cabart's cyclic vector identity. */
function parallelsCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.points) {
    return {
      found: false,
      valid: false,
      equilateral: false,
      note: "The three corners are collinear or too close together, so there is no triangle.",
    };
  }
  const { a, b, c } = g.sides;
  const AB = vec(g.A, g.B);
  const BC = vec(g.B, g.C);
  const CA = vec(g.C, g.A);
  const cyclicVector = {
    x: a * b * AB.x + b * c * BC.x + c * a * CA.x,
    y: a * b * AB.y + b * c * BC.y + c * a * CA.y,
  };
  const abED = scale(vec(g.points.E, g.points.D), a * b);
  const acLK = scale(vec(g.points.L, g.points.K), a * c);
  const bcNM = scale(vec(g.points.N, g.points.M), b * c);
  const maxVectorError = Math.max(
    C.distance(abED, cyclicVector),
    C.distance(acLK, cyclicVector),
    C.distance(bcNM, cyclicVector),
  );

  if (g.equilateral) {
    return {
      found: false,
      valid: true,
      equilateral: true,
      cyclicVector: pt(cyclicVector),
      scaledVectors: { abED: pt(abED), acLK: pt(acLK), bcNM: pt(bcNM) },
      maxVectorError: r6(maxVectorError),
      tolerance: TOLERANCE,
      vectorIdentityHolds: maxVectorError < TOLERANCE,
      note:
        "In an equilateral triangle (a = b = c), D = E = C, K = L = B, and M = N = A, so all three lines collapse to points and the cyclic vector vanishes.",
    };
  }

  const validPairs = g.pairs.filter((p) => p.validLine && p.angleDeg !== null);
  let maxAngleDiffDeg = 0;
  for (let i = 0; i < validPairs.length; i++) {
    for (let j = i + 1; j < validPairs.length; j++) {
      const diff = lineAngleDiffDeg(validPairs[i].angleDeg as number, validPairs[j].angleDeg as number);
      if (diff > maxAngleDiffDeg) maxAngleDiffDeg = diff;
    }
  }

  return {
    found: true,
    valid: true,
    equilateral: false,
    validLineCount: validPairs.length,
    commonAngleDeg: g.commonAngleDeg === null ? null : r6(g.commonAngleDeg),
    anglesDeg: {
      DE: g.pairs[0].angleDeg === null ? null : r6(g.pairs[0].angleDeg),
      KL: g.pairs[1].angleDeg === null ? null : r6(g.pairs[1].angleDeg),
      MN: g.pairs[2].angleDeg === null ? null : r6(g.pairs[2].angleDeg),
    },
    maxAngleDiffDeg: r6(maxAngleDiffDeg),
    parallel: maxAngleDiffDeg < TOLERANCE,
    cyclicVector: pt(cyclicVector),
    scaledVectors: { abED: pt(abED), acLK: pt(acLK), bcNM: pt(bcNM) },
    maxVectorError: r6(maxVectorError),
    tolerance: TOLERANCE,
    vectorIdentityHolds: maxVectorError < TOLERANCE,
    note:
      "By Michel Cabart's vector identity, ab*ED = ac*LK = bc*NM = ab*AB + bc*BC + ca*CA, so the three non-degenerate segments are positive scalar multiples of one cyclic vector and therefore parallel.",
  };
}

/** Verify that the incircle touchpoints Ta, Tb, Tc are the exact midpoints of (D,L), (E,M), (K,N). */
function incircleMidpointsCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.incircle || !g.points) {
    return {
      found: false,
      note: "The triangle is degenerate, so the incircle and constructed pairs are undefined.",
    };
  }
  const [Ta, Tb, Tc] = g.incircle.touch;
  const midDL = C.midpoint(g.points.D, g.points.L);
  const midEM = C.midpoint(g.points.E, g.points.M);
  const midKN = C.midpoint(g.points.K, g.points.N);
  const errBC = C.distance(midDL, Ta);
  const errAC = C.distance(midEM, Tb);
  const errAB = C.distance(midKN, Tc);
  const maxMidpointError = Math.max(errBC, errAC, errAB);

  return {
    found: true,
    incircle: {
      center: pt(g.incircle.center),
      radius: r6(g.incircle.radius),
      touch: { Ta: pt(Ta), Tb: pt(Tb), Tc: pt(Tc) },
    },
    midpoints: { DL: pt(midDL), EM: pt(midEM), KN: pt(midKN) },
    errors: { BC: r6(errBC), AC: r6(errAC), AB: r6(errAB) },
    maxMidpointError: r6(maxMidpointError),
    tolerance: TOLERANCE,
    allMidpointsMatch: maxMidpointError < TOLERANCE,
    note:
      "On each side line, the incircle touchpoint is the exact midpoint of the two constructed points: Ta = mid(D, L) on BC, Tb = mid(E, M) on AC, and Tc = mid(K, N) on AB.",
  };
}

/** Verify that the three parallel lines are perpendicular to the line OI. */
function oiPerpendicularCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.incircle || !g.circumcenter) {
    return {
      found: false,
      note: "The triangle is degenerate, so the incenter I and circumcenter O are undefined.",
    };
  }
  const I = g.incircle.center;
  const O = g.circumcenter;
  const oiDistance = C.distance(O, I);
  const oiAngleDeg = C.lineAngleDeg(O, I);
  if (g.equilateral || oiAngleDeg === null || g.commonAngleDeg === null) {
    return {
      found: false,
      equilateral: g.equilateral,
      circumcenter: pt(O),
      incenter: pt(I),
      oiDistance: r6(oiDistance),
      note:
        "In an equilateral triangle, O and I coincide (OI has zero length) and the three parallel lines collapse to points.",
    };
  }
  const angleBetweenDeg = lineAngleDiffDeg(g.commonAngleDeg, oiAngleDeg);
  const perpErrorDeg = Math.abs(90 - angleBetweenDeg);
  return {
    found: true,
    circumcenter: pt(O),
    incenter: pt(I),
    oiDistance: r6(oiDistance),
    oiAngleDeg: r6(oiAngleDeg),
    parallelAngleDeg: r6(g.commonAngleDeg),
    angleBetweenDeg: r6(angleBetweenDeg),
    perpErrorDeg: r6(perpErrorDeg),
    toleranceDeg: TOLERANCE,
    perpendicular: perpErrorDeg < TOLERANCE,
    note:
      "The common direction of DE, KL, and MN is perpendicular to the Euler-like segment OI joining the circumcenter O and incenter I.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place triangle corners A, B, C in the 400 by 250 viewBox (y down, margin 4) and report side lengths a, b, c, the six constructed points D, E, K, L, M, N, the three line pairs DE, KL, MN, the incircle, circumcenter, and common parallel direction. A, B, C are {x,y} objects with x in 4..396 and y in 4..246; showNames, showConstruction, showIncircle are booleans. Anything omitted is as the page opens.",
      args: '{ "showIncircle": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    parallels_check: {
      describe:
        "Verify with the real core that DE, KL, and MN are parallel and satisfy Michel Cabart's cyclic vector identity ab*ED = ac*LK = bc*NM = ab*AB + bc*BC + ca*CA. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return parallelsCheck(C, stateFromArgs(C, args));
      },
    },
    incircle_midpoints: {
      describe:
        "Verify with the real core that the incircle touchpoints Ta, Tb, Tc on BC, AC, AB are the exact midpoints of (D, L), (E, M), and (K, N). Accepts the same A, B, C and show flags as picture.",
      args: '{ "showIncircle": true }',
      run: (args) => {
        const C = core();
        return incircleMidpointsCheck(C, stateFromArgs(C, args));
      },
    },
    oi_perpendicular: {
      describe:
        "Verify with the real core that the common direction of DE, KL, and MN is perpendicular to the line OI joining the circumcenter O and incenter I. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return oiPerpendicularCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Parallels in a Triangle state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Parallels in a Triangle position");
  const opening = C.start();
  const openingPicture =
    s.V.every((p, i) => p.x === opening.V[i].x && p.y === opening.V[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    parallelsCheck: parallelsCheck(C, s),
    incircleMidpointsCheck: incircleMidpointsCheck(C, s),
    oiPerpendicularCheck: oiPerpendicularCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved corners A, B, C are rebuilt with the same core the page draws with; if the triangle is collinear, no lines are drawn, and if equilateral, the three parallel lines collapse to points.",
  };
}
