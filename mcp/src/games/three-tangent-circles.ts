/*
 * run_game_logic actions and saved-position reader for Three Tangent Circles.
 *
 * The real core is three-tangent-circles/three-tangent-circles-core.js (global
 * ThreeTangentCirclesCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 520 x 420 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction (Hadamard, Lecons de geometrie elementaire #322):
 * Given three non-collinear centers O1, O2, O3, there is a unique triple of
 * pairwise externally tangent circles C1, C2, C3 with radii
 *   r1 = s - d1,  r2 = s - d2,  r3 = s - d3,
 * where d1 = |O2 O3|, d2 = |O3 O1|, d3 = |O1 O2|, and s = (d1 + d2 + d3) / 2.
 * For each cyclic (k, i, j), let Pk be the touch point of Ci and Cj. Extending
 * line Pi Pj meets Ci again at Qk and Cj again at Rk. By negative homothety at
 * Pj and Pi, Oi Qk || Ok Oj and Oj Rk || Ok Oi, so their intersection Ak
 * completes parallelogram Oi Ok Oj Ak (Ak = Oi + Oj - Ok). The circle (Ak)
 * internally tangent to Ci at Qk and to Cj at Rk has radius
 *   Ak Qk = Ak Oi + Oi Qk = (rj + rk) + ri = r1 + r2 + r3 = s,
 * independent of k, so (A1), (A2), (A3) are congruent and A1 A2 A3 is the
 * anticomplementary triangle of O1 O2 O3.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; r: number };
type Flags = {
  showNames: boolean;
  showA1: boolean;
  showA2: boolean;
  showA3: boolean;
};
type State = { O: [Pt, Pt, Pt] } & Flags;
type InvalidFacts = {
  valid: false;
  reason: "collinear";
  O: [Pt, Pt, Pt];
  d: [number, number, number];
  r: [number, number, number];
};
type ValidFacts = {
  valid: true;
  O: [Pt, Pt, Pt];
  d: [number, number, number];
  r: [number, number, number];
  R: number;
  C: [Circle, Circle, Circle];
  A: [Circle, Circle, Circle];
  P: [Pt, Pt, Pt];
  Q: [Pt, Pt, Pt];
  Rpts: [Pt, Pt, Pt];
};
type Facts = InvalidFacts | ValidFacts;
type Core = {
  APPLET: { width: number; height: number; margin: number };
  CYCLIC: readonly (readonly [number, number, number])[];
  distance(p: Pt, q: Pt): number;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  commonPointExternal(c1: Circle, c2: Circle): Pt;
  commonPointInternal(outer: Circle, inner: Circle): Pt;
  getCircle(ok: Pt, oi: Pt, oj: Pt, radius: number): Circle;
  start(): State;
  withPoint(state: State, index: number, pt: Pt): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  compute(state: State): Facts;
};

const CENTER_NAMES = ["O1", "O2", "O3"] as const;
const FLAGS = ["showNames", "showA1", "showA2", "showA3"] as const;
const TOLERANCE = 1e-6;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeTangentCirclesCore: Core }>)["three-tangent-circles"]
    .ThreeTangentCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle): { center: Pt; radius: number } => ({ center: pt(c.center), radius: r6(c.r) });
const midpoint = (p: Pt, q: Pt): Pt => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
const triangleArea = (a: Pt, b: Pt, c: Pt): number =>
  Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) / 2;

function distToLine(C: Core, p: Pt, a: Pt, b: Pt): number {
  const ab = C.distance(a, b);
  if (ab < 1e-12) return NaN;
  return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / ab;
}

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
  exactFields(source, ["O", ...FLAGS], label);
  if (!Array.isArray(source.O) || source.O.length !== 3) {
    throw new Error(`${label} O must be an array of three centers [O1, O2, O3]`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    const p = pointValue(C, source.O[i], `${label} O[${i}] (${CENTER_NAMES[i]})`);
    s = C.withPoint(s, i, p);
  }
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; any of O1, O2, O3 and the show flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(CENTER_NAMES as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    const name = CENTER_NAMES[i];
    if (name in args) {
      s = C.withPoint(s, i, pointValue(C, args[name], `argument "${name}"`));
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

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showA1: s.showA1,
    showA2: s.showA2,
    showA3: s.showA3,
  };
}

/** The whole picture from one compute(); null geometry appears when O1, O2, O3 are collinear. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  const centers = { O1: pt(g.O[0]), O2: pt(g.O[1]), O3: pt(g.O[2]) };
  const sides = { d1: r6(g.d[0]), d2: r6(g.d[1]), d3: r6(g.d[2]) };
  const radii = { r1: r6(g.r[0]), r2: r6(g.r[1]), r3: r6(g.r[2]) };
  if (!g.valid) {
    return {
      centers,
      valid: false,
      reason: g.reason,
      sides,
      radii,
      semiperimeter: null,
      circles: null,
      outerCircles: null,
      touchPoints: null,
      crossings: null,
      shown: shownFlags(s),
      note:
        "Centers O1, O2, O3 are collinear, so at least one radius r_k = s - d_k is not positive and three mutually externally tangent circles cannot form.",
    };
  }
  return {
    centers,
    valid: true,
    reason: null,
    sides,
    radii,
    semiperimeter: r6(g.R),
    circles: { C1: circle(g.C[0]), C2: circle(g.C[1]), C3: circle(g.C[2]) },
    outerCircles: { A1: circle(g.A[0]), A2: circle(g.A[1]), A3: circle(g.A[2]) },
    touchPoints: { P1: pt(g.P[0]), P2: pt(g.P[1]), P3: pt(g.P[2]) },
    crossings: {
      Q1: pt(g.Q[0]),
      R1: pt(g.Rpts[0]),
      Q2: pt(g.Q[1]),
      R2: pt(g.Rpts[1]),
      Q3: pt(g.Q[2]),
      R3: pt(g.Rpts[2]),
    },
    shown: shownFlags(s),
    note:
      "Circles C1, C2, C3 centered at O1, O2, O3 are pairwise externally tangent at P1, P2, P3 with radii r1, r2, r3 summing to the semiperimeter s = r1 + r2 + r3. Each outer circle (Ak) is internally tangent to Ci at Qk and to Cj at Rk and has radius s.",
  };
}

/** Verify pairwise external tangency of C1, C2, C3, internal tangency of A1, A2, A3, and chord collinearity. */
function tangencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      reason: g.reason,
      note: "Centers O1, O2, O3 are collinear, so no mutually tangent circles or outer circles exist.",
    };
  }

  let maxExternalError = 0;
  let maxInternalError = 0;
  let maxChordError = 0;

  const external = C.CYCLIC.map(([k, i, j]) => {
    const centerGap = Math.abs(C.distance(g.O[i], g.O[j]) - (g.r[i] + g.r[j]));
    const touchI = Math.abs(C.distance(g.O[i], g.P[k]) - g.r[i]);
    const touchJ = Math.abs(C.distance(g.O[j], g.P[k]) - g.r[j]);
    const err = Math.max(centerGap, touchI, touchJ);
    maxExternalError = Math.max(maxExternalError, err);
    return {
      point: `P${k + 1}`,
      circles: [`C${i + 1}`, `C${j + 1}`],
      centerDistance: r6(C.distance(g.O[i], g.O[j])),
      sumOfRadii: r6(g.r[i] + g.r[j]),
      error: r6(err),
      tangent: err < TOLERANCE,
    };
  });

  const internal = C.CYCLIC.map(([k, i, j]) => {
    const ak = g.A[k];
    const centerGapI = Math.abs(C.distance(ak.center, g.O[i]) + g.r[i] - ak.r);
    const centerGapJ = Math.abs(C.distance(ak.center, g.O[j]) + g.r[j] - ak.r);
    const onAkQ = Math.abs(C.distance(ak.center, g.Q[k]) - ak.r);
    const onAkR = Math.abs(C.distance(ak.center, g.Rpts[k]) - ak.r);
    const onCiQ = Math.abs(C.distance(g.O[i], g.Q[k]) - g.r[i]);
    const onCjR = Math.abs(C.distance(g.O[j], g.Rpts[k]) - g.r[j]);
    const err = Math.max(centerGapI, centerGapJ, onAkQ, onAkR, onCiQ, onCjR);
    maxInternalError = Math.max(maxInternalError, err);

    const chordErrPi = distToLine(C, g.P[i], g.Q[k], g.Rpts[k]);
    const chordErrPj = distToLine(C, g.P[j], g.Q[k], g.Rpts[k]);
    const chordErr = Math.max(chordErrPi, chordErrPj);
    maxChordError = Math.max(maxChordError, chordErr);

    return {
      circle: `A${k + 1}`,
      touches: [
        { circle: `C${i + 1}`, at: `Q${k + 1}` },
        { circle: `C${j + 1}`, at: `R${k + 1}` },
      ],
      tangencyError: r6(err),
      tangent: err < TOLERANCE,
      chordThroughTouchPoints: [`P${i + 1}`, `P${j + 1}`],
      chordError: r6(chordErr),
      chordCollinear: chordErr < TOLERANCE,
    };
  });

  return {
    found: true,
    external,
    internal,
    maxExternalError: r6(maxExternalError),
    maxInternalError: r6(maxInternalError),
    maxChordError: r6(maxChordError),
    allExternalTangent: maxExternalError < TOLERANCE,
    allInternalTangent: maxInternalError < TOLERANCE,
    allChordsCollinear: maxChordError < TOLERANCE,
    allTangent: maxExternalError < TOLERANCE && maxInternalError < TOLERANCE && maxChordError < TOLERANCE,
    tolerance: TOLERANCE,
    note:
      "C1, C2, C3 touch externally at P1, P2, P3; each (Ak) touches Ci internally at Qk and Cj internally at Rk; and each chord Qk Rk passes through both Pi and Pj.",
  };
}

/** Verify the three parallelograms Oi Ok Oj Ak and why all three outer circles share radius R = r1 + r2 + r3 = s. */
function parallelogramCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      reason: g.reason,
      note: "Centers O1, O2, O3 are collinear, so the parallelograms Oi Ok Oj Ak collapse.",
    };
  }

  let maxVertexError = 0;
  let maxRadiusError = 0;

  const parallelograms = C.CYCLIC.map(([k, i, j]) => {
    const oi = g.O[i];
    const ok = g.O[k];
    const oj = g.O[j];
    const ak = g.A[k].center;
    const expectedAk = { x: oi.x + oj.x - ok.x, y: oi.y + oj.y - ok.y };
    const vertexError = C.distance(ak, expectedAk);
    const akOi = C.distance(ak, oi);
    const akOj = C.distance(ak, oj);
    const okOj = C.distance(ok, oj);
    const okOi = C.distance(ok, oi);
    const radiusViaQ = akOi + C.distance(oi, g.Q[k]);
    const radiusViaR = akOj + C.distance(oj, g.Rpts[k]);
    const radiusError = Math.max(
      Math.abs(g.A[k].r - g.R),
      Math.abs(radiusViaQ - g.R),
      Math.abs(radiusViaR - g.R),
    );
    maxVertexError = Math.max(maxVertexError, vertexError);
    maxRadiusError = Math.max(maxRadiusError, radiusError);
    return {
      label: `O${i + 1}O${k + 1}O${j + 1}A${k + 1}`,
      center: pt(ak),
      vertexError: r6(vertexError),
      oppositeSides: {
        AkOi: r6(akOi),
        OkOj: r6(okOj),
        AkOj: r6(akOj),
        OkOi: r6(okOi),
      },
      radius: r6(g.A[k].r),
      radiusViaQ: r6(radiusViaQ),
      radiusViaR: r6(radiusViaR),
      radiusError: r6(radiusError),
      isParallelogram: vertexError < TOLERANCE && Math.abs(akOi - okOj) < TOLERANCE && Math.abs(akOj - okOi) < TOLERANCE,
    };
  });

  const radii = g.A.map((c) => c.r);
  const radiusSpread = Math.max(...radii) - Math.min(...radii);
  const allParallelograms = parallelograms.every((p) => p.isParallelogram);
  const allRadiiEqual = radiusSpread < TOLERANCE && maxRadiusError < TOLERANCE;

  return {
    found: true,
    commonRadius: r6(g.R),
    semiperimeter: r6((g.d[0] + g.d[1] + g.d[2]) / 2),
    radiusSpread: r6(radiusSpread),
    maxVertexError: r6(maxVertexError),
    maxRadiusError: r6(maxRadiusError),
    parallelograms,
    allParallelograms,
    allRadiiEqual,
    tolerance: TOLERANCE,
    note:
      "Negative homothety at Pj and Pi makes Oi Qk || Ok Oj and Oj Rk || Ok Oi, so Oi Ok Oj Ak is a parallelogram with Ak Oi = Ok Oj = rj + rk. Adding Oi Qk = ri gives Ak Qk = r1 + r2 + r3 = s for all k = 1, 2, 3.",
  };
}

/** Verify that A1 A2 A3 is the anticomplementary triangle of O1 O2 O3 (each Ok is the midpoint of Ai Aj). */
function anticomplementaryCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      reason: g.reason,
      note: "Centers O1, O2, O3 are collinear, so triangle A1 A2 A3 is not formed.",
    };
  }

  let maxMidpointError = 0;
  let maxSideRatioError = 0;

  const edges = C.CYCLIC.map(([k, i, j]) => {
    const mid = midpoint(g.A[i].center, g.A[j].center);
    const midpointError = C.distance(mid, g.O[k]);
    const outerSide = C.distance(g.A[i].center, g.A[j].center);
    const innerSide = g.d[k];
    const sideRatio = outerSide / innerSide;
    maxMidpointError = Math.max(maxMidpointError, midpointError);
    maxSideRatioError = Math.max(maxSideRatioError, Math.abs(sideRatio - 2));
    return {
      outerEdge: `A${i + 1}A${j + 1}`,
      midpoint: pt(mid),
      expectedCenter: `O${k + 1}`,
      midpointError: r6(midpointError),
      outerLength: r6(outerSide),
      innerLength: r6(innerSide),
      sideRatio: r6(sideRatio),
    };
  });

  const innerArea = triangleArea(g.O[0], g.O[1], g.O[2]);
  const outerArea = triangleArea(g.A[0].center, g.A[1].center, g.A[2].center);
  const areaRatio = outerArea / innerArea;
  const isAnticomplementary =
    maxMidpointError < TOLERANCE &&
    maxSideRatioError < TOLERANCE &&
    Math.abs(areaRatio - 4) < TOLERANCE;

  return {
    found: true,
    edges,
    innerArea: r6(innerArea),
    outerArea: r6(outerArea),
    areaRatio: r6(areaRatio),
    maxMidpointError: r6(maxMidpointError),
    maxSideRatioError: r6(maxSideRatioError),
    isAnticomplementary,
    tolerance: TOLERANCE,
    note:
      "Because Ak = Oi + Oj - Ok, each center Ok is the exact midpoint of Ai Aj, every side of A1 A2 A3 is twice the opposite side of O1 O2 O3, and area(A1 A2 A3) = 4 * area(O1 O2 O3).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place centers O1, O2, O3 in the 520 by 420 viewBox (y down) and report the three mutually externally tangent circles C1, C2, C3, their touch points P1, P2, P3, the three congruent outer circles A1, A2, A3 of radius s = r1 + r2 + r3, and the crossings Qk, Rk. O1, O2, O3 are { x, y } inside 14..506 by 14..406; showNames, showA1, showA2, showA3 are booleans. Anything omitted is as the page opens.",
      args: '{ "O1": { "x": 200, "y": 240 }, "showA2": true, "showA3": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    tangency_check: {
      describe:
        "Verify that C1, C2, C3 are pairwise externally tangent at P1, P2, P3, that each outer circle (Ak) is internally tangent to Ci at Qk and to Cj at Rk, and that each chord Qk Rk passes through Pi and Pj. Accepts the same O1, O2, O3 and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return tangencyCheck(C, stateFromArgs(C, args));
      },
    },
    parallelogram_check: {
      describe:
        "Verify the three parallelograms Oi Ok Oj Ak (Ak = Oi + Oj - Ok) and check that every outer circle (Ak) has the exact same radius Ak Qk = (rj + rk) + ri = r1 + r2 + r3 = s. Accepts the same O1, O2, O3 and show flags as picture.",
      args: '{ "showA1": true, "showA2": true, "showA3": true }',
      run: (args) => {
        const C = core();
        return parallelogramCheck(C, stateFromArgs(C, args));
      },
    },
    anticomplementary_check: {
      describe:
        "Verify that triangle A1 A2 A3 is the anticomplementary triangle of O1 O2 O3: each Ok is the midpoint of Ai Aj, each outer side is twice the corresponding inner side, and the area ratio is 4. Accepts the same O1, O2, O3 and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return anticomplementaryCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Tangent Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Tangent Circles position");
  const opening = C.start();
  const openingPicture =
    s.O.every((p, i) => p.x === opening.O[i].x && p.y === opening.O[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    tangencyCheck: tangencyCheck(C, s),
    parallelogramCheck: parallelogramCheck(C, s),
    anticomplementaryCheck: anticomplementaryCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved centers O1, O2, O3 are rebuilt with the same core the page draws with; if the three centers are collinear, the circles cannot form and the checks report that nothing was found.",
  };
}
