/*
 * run_game_logic actions and saved-position reader for Touching Circles and Concurrency.
 *
 * The real core is touching-circles-and-concurrency/touching-circles-and-concurrency-core.js
 * (global TouchingCirclesAndConcurrencyCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's 400 x 300 viewBox,
 * y down. See _shared.ts for the module shape.
 *
 * The construction (problem by Ionut Onisor, Bucharest): in an acute triangle ABC with
 * altitude feet Ha, Hb, Hc, draw through each pair (Hb, Hc), (Hc, Ha), (Ha, Hb) a circle
 * internally tangent to the circumcircle of ABC at A', B', C' respectively, choosing the
 * touchpoint separated from the opposite vertex by the side line. Then:
 *   1. Lines AA', BB', CC' concur at a point P (in fact, concurrency holds for all four
 *      odd-separated combinations of the two tangent circles per side).
 *   2. Lines HaA', HbB', HcC' concur at a point K on the Euler line of ABC — the pole of
 *      the radical axis of the circumcircle and nine-point circle with respect to the
 *      circumcircle — regardless of which of the two tangent circles is chosen on each side.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Line = { a: Pt; b: Pt };
type Flags = {
  showNames: boolean;
  showPremises: boolean;
  showExtra: boolean;
};
type State = {
  V: [Pt, Pt, Pt];
  coefs: [number, number, number];
} & Flags;
type TangentSolution = {
  center: Pt;
  radius: number;
  tangencyPoint: Pt;
  coef: number;
  internal: boolean;
};
type InvalidFacts = {
  valid: false;
  A: Pt;
  B: Pt;
  C: Pt;
};
type ValidFacts = {
  valid: true;
  A: Pt;
  B: Pt;
  C: Pt;
  angles: { alpha: number; beta: number; gamma: number };
  isAcute: boolean;
  Ha: Pt;
  Hb: Pt;
  Hc: Pt;
  Ma: Pt;
  Mb: Pt;
  Mc: Pt;
  bisectors: [Line | null, Line | null, Line | null];
  centers: [Pt, Pt, Pt];
  circle: Circle;
  circles: [Circle | null, Circle | null, Circle | null];
  circleN: Circle | null;
  Ap: Pt | null;
  Bp: Pt | null;
  Cp: Pt | null;
  touchCount: number;
  allTouching: boolean;
  finished: boolean;
  effectiveShowExtra: boolean;
  P: Pt | null;
  pSpread: number | null;
  K: Pt | null;
  kSpread: number | null;
  G: Pt;
  H: Pt | null;
  targets: [TangentSolution | null, TangentSolution | null, TangentSolution | null];
  solutions: [TangentSolution[], TangentSolution[], TangentSolution[]];
};
type Facts = InvalidFacts | ValidFacts;

type Core = {
  APPLET: { width: number; height: number; margin: number; touchTol: number };
  INIT_ANGLES: number[];
  INIT_COEFS: number[];
  start(): State;
  withVertex(state: State, name: "A" | "B" | "C" | number, p: Pt): State;
  withCenter(state: State, idx: number, p: Pt): State;
  withFlag(state: State, flag: keyof Flags, value: boolean): State;
  snapTangent(state: State): State;
  compute(state: State): Facts;
  findTangentCircles(p1: Pt, p2: Pt, outerCircle: Circle): TangentSolution[];
  checkCircleTouching(c1: Circle, c2: Circle, p3: Pt, p4: Pt, p5: Pt): Pt | null;
  orientation(a: Pt, b: Pt, c: Pt): number;
  distance(p: Pt, q: Pt): number;
  foot(p: Pt, q: Pt, r: Pt): Pt | null;
  lineIntersection(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
};

const NAMES = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showPremises", "showExtra"] as const;
const COEF_LIMIT = 50;
const TOLERANCE = 1e-5;

const core = (): Core =>
  (cores as unknown as Record<string, { TouchingCirclesAndConcurrencyCore: Core }>)[
    "touching-circles-and-concurrency"
  ].TouchingCirclesAndConcurrencyCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const optNum = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? r6(v) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p == null ? null : { x: r6(p.x), y: r6(p.y) };
const circle = (c: Circle | null | undefined): { center: Pt | null; radius: number } | null =>
  c == null ? null : { center: pt(c.center), radius: r6(c.radius) };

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

function coefsValue(value: unknown, label: string): [number, number, number] {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new Error(`${label} must be an array of three numbers [coefA, coefB, coefC]`);
  }
  const out: number[] = [];
  for (let i = 0; i < 3; i++) {
    const v = value[i];
    if (typeof v !== "number" || !Number.isFinite(v) || Math.abs(v) > COEF_LIMIT) {
      throw new Error(`${label}[${i}] must be a finite number in -${COEF_LIMIT}..${COEF_LIMIT}`);
    }
    out.push(v);
  }
  return out as [number, number, number];
}

/** Rebuild the page's state through the core's own start(), withVertex(), and withFlag(). */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["V", "coefs", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three corners [A, B, C]`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) {
    const name = NAMES[i];
    const p = pointValue(C, source.V[i], `${label} V[${i}] (${name})`);
    s = C.withVertex(s, name, p);
  }
  const coefs = coefsValue(source.coefs, `${label} coefs`);
  s = { ...s, coefs };
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; vertices, coefs, snap, and flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = [...NAMES, "coefs", "snap", ...FLAGS];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  let s = C.start();
  for (const name of NAMES) {
    if (name in args) {
      s = C.withVertex(s, name, pointValue(C, args[name], `argument "${name}"`));
    }
  }
  if ("coefs" in args) {
    s = { ...s, coefs: coefsValue(args.coefs, 'argument "coefs"') };
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") throw new Error(`argument "${flag}" must be true or false`);
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  if ("snap" in args) {
    if (typeof args.snap !== "boolean") throw new Error('argument "snap" must be true or false');
    if (args.snap) s = C.snapTangent(s);
  }
  return s;
}

function shownFlags(s: State): Flags {
  return {
    showNames: s.showNames,
    showPremises: s.showPremises,
    showExtra: s.showExtra,
  };
}

function tripleIntersection(
  C: Core,
  a1: Pt,
  a2: Pt,
  b1: Pt,
  b2: Pt,
  c1: Pt,
  c2: Pt,
): { point: Pt; spread: number } | null {
  if (
    C.distance(a1, a2) < 1e-9 ||
    C.distance(b1, b2) < 1e-9 ||
    C.distance(c1, c2) < 1e-9
  ) {
    return null;
  }
  const p1 = C.lineIntersection(a1, a2, b1, b2);
  const p2 = C.lineIntersection(b1, b2, c1, c2);
  const p3 = C.lineIntersection(c1, c2, a1, a2);
  if (!p1 || !p2 || !p3) return null;
  const point = {
    x: (p1.x + p2.x + p3.x) / 3,
    y: (p1.y + p2.y + p3.y) / 3,
  };
  const spread = Math.max(C.distance(p1, p2), C.distance(p2, p3), C.distance(p3, p1));
  return { point, spread };
}

function distToLine(C: Core, p: Pt, a: Pt, b: Pt): number {
  const ab = C.distance(a, b);
  if (ab < 1e-12) return NaN;
  return Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / ab;
}

/** The whole picture from one compute(); null fields appear when ABC collapses to a line. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
      valid: false,
      anglesDeg: null,
      isAcute: false,
      altitudeFeet: null,
      circumcircle: null,
      ninePointCircle: null,
      coefs: s.coefs.map(r6),
      touchCircles: null,
      tangencyPoints: { Ap: null, Bp: null, Cp: null },
      touchCount: 0,
      allTouching: false,
      finished: false,
      effectiveShowExtra: false,
      concurrencyP: null,
      concurrencyK: null,
      eulerPoints: null,
      targetCoefs: [null, null, null],
      shown: shownFlags(s),
      note: "Triangle ABC is collinear, so it has no circumcircle, altitude feet, or tangent circles.",
    };
  }
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    valid: true,
    anglesDeg: {
      alpha: optNum(g.angles.alpha),
      beta: optNum(g.angles.beta),
      gamma: optNum(g.angles.gamma),
    },
    isAcute: g.isAcute,
    altitudeFeet: { Ha: pt(g.Ha), Hb: pt(g.Hb), Hc: pt(g.Hc) },
    circumcircle: circle(g.circle),
    ninePointCircle: circle(g.circleN),
    coefs: s.coefs.map(r6),
    touchCircles: {
      circleA: circle(g.circles[0]),
      circleB: circle(g.circles[1]),
      circleC: circle(g.circles[2]),
    },
    tangencyPoints: { Ap: pt(g.Ap), Bp: pt(g.Bp), Cp: pt(g.Cp) },
    touchCount: g.touchCount,
    allTouching: g.allTouching,
    finished: g.finished,
    effectiveShowExtra: g.effectiveShowExtra,
    concurrencyP: g.P ? { point: pt(g.P), spread: optNum(g.pSpread) } : null,
    concurrencyK: g.K ? { point: pt(g.K), spread: optNum(g.kSpread) } : null,
    eulerPoints: {
      O: pt(g.circle.center),
      G: pt(g.G),
      N: pt(g.circleN ? g.circleN.center : null),
      H: pt(g.H),
    },
    targetCoefs: g.targets.map((t) => (t ? r6(t.coef) : null)),
    shown: shownFlags(s),
    note: !g.isAcute
      ? "Triangle ABC is not acute: two altitude feet lie outside the circumcircle, so two of the three pairs have no circle tangent to the circumcircle."
      : g.finished
        ? "All three circles touch the circumcircle at A', B', C'. Lines AA', BB', CC' concur at P, and lines HaA', HbB', HcC' concur at K on the Euler line through O, G, N, H."
        : `${g.touchCount} of 3 circles currently touch the circumcircle (within ${C.APPLET.touchTol} board unit). Slide the circle centers along their perpendicular bisectors or use snap: true to jump to exact tangency.`,
  };
}

/** Inspect current circle tangency status and analytical tangent solutions for each side. */
function tangencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so no circumcircle or tangent circles exist.",
    };
  }
  const O = g.circle.center;
  const R = g.circle.radius;
  const touches = [g.Ap, g.Bp, g.Cp];
  const pairs = [
    { side: "A", feet: "HbHc", q1: g.B, q2: g.C, ref: g.A },
    { side: "B", feet: "HcHa", q1: g.C, q2: g.A, ref: g.B },
    { side: "C", feet: "HaHb", q1: g.A, q2: g.B, ref: g.C },
  ];
  const sides = pairs.map((info, i) => {
    const ck = g.circles[i];
    const target = g.targets[i];
    const sols = g.solutions[i];
    const internalCount = sols.filter((sol) => sol.internal).length;
    const gapToInternalTangency = ck
      ? Math.abs(Math.abs(R - ck.radius) - C.distance(O, ck.center))
      : null;
    const footPairInsideCircumcircle =
      internalCount === 2;
    return {
      side: info.side,
      feet: info.feet,
      currentCoef: r6(s.coefs[i]),
      currentCircle: circle(ck),
      gapToInternalTangency: optNum(gapToInternalTangency),
      isTouching: Boolean(touches[i]),
      tangencyPoint: pt(touches[i]),
      solutionCount: sols.length,
      internalSolutionCount: internalCount,
      footPairInsideCircumcircle,
      oppositeTarget: target
        ? {
            coef: r6(target.coef),
            center: pt(target.center),
            radius: r6(target.radius),
            tangencyPoint: pt(target.tangencyPoint),
          }
        : null,
      coefOffsetFromTarget: target ? r6(s.coefs[i] - target.coef) : null,
    };
  });

  const feetInside = {
    Ha: C.distance(O, g.Ha) < R - 1e-6,
    Hb: C.distance(O, g.Hb) < R - 1e-6,
    Hc: C.distance(O, g.Hc) < R - 1e-6,
  };

  return {
    found: true,
    isAcute: g.isAcute,
    anglesDeg: {
      alpha: r6(g.angles.alpha),
      beta: r6(g.angles.beta),
      gamma: r6(g.angles.gamma),
    },
    feetInsideCircumcircle: feetInside,
    touchCount: g.touchCount,
    allTouching: g.allTouching,
    touchTolerance: C.APPLET.touchTol,
    sides,
    note: g.isAcute
      ? "In an acute triangle, all three altitude feet lie strictly inside the circumcircle, so every pair of feet has exactly two circles internally tangent to the circumcircle: one with touchpoint separated from the opposite vertex, and one on the same side."
      : "In a non-acute triangle, at least one altitude foot lies on or outside the circumcircle, so the pairs containing an exterior foot straddle the circumcircle and have no tangent circle.",
  };
}

/** Verify concurrency of AA', BB', CC', the trig-Ceva ratio product = 1, and all 8 tangent choices. */
function cevaConcurrencyCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so no circumcircle or cevians AA', BB', CC' exist.",
    };
  }
  if (!g.isAcute || !g.targets[0] || !g.targets[1] || !g.targets[2]) {
    return {
      found: false,
      isAcute: g.isAcute,
      anglesDeg: {
        alpha: r6(g.angles.alpha),
        beta: r6(g.angles.beta),
        gamma: r6(g.angles.gamma),
      },
      note: "Triangle ABC is not acute, so not all three tangent circles exist.",
    };
  }

  const [tA, tB, tC] = g.targets;
  const Ap = tA.tangencyPoint;
  const Bp = tB.tangencyPoint;
  const Cp = tC.tangencyPoint;

  const pExact = tripleIntersection(C, g.A, Ap, g.B, Bp, g.C, Cp);
  const exactConcurrent = Boolean(pExact && pExact.spread < TOLERANCE);

  const ratioA = C.distance(g.B, Ap) / C.distance(g.C, Ap);
  const ratioB = C.distance(g.C, Bp) / C.distance(g.A, Bp);
  const ratioC = C.distance(g.A, Cp) / C.distance(g.B, Cp);
  const cevaProduct = ratioA * ratioB * ratioC;
  const cevaProductHolds = Math.abs(cevaProduct - 1) < TOLERANCE;

  // Check all 2^3 = 8 combinations of internal tangent circles (opposite vs same side).
  const internalSols = g.solutions.map((sols) => sols.filter((sol) => sol.internal));
  const refs: Array<[Pt, Pt, Pt]> = [
    [g.B, g.C, g.A],
    [g.C, g.A, g.B],
    [g.A, g.B, g.C],
  ];
  const classified = internalSols.map((sols, i) => {
    const [q1, q2, ref] = refs[i];
    const oRef = C.orientation(q1, q2, ref);
    return sols.map((sol) => ({
      sol,
      separated: C.orientation(q1, q2, sol.tangencyPoint) === -oRef,
    }));
  });

  let oddSeparatedCount = 0;
  let oddSeparatedConcurrentCount = 0;
  let evenSeparatedCount = 0;
  let evenSeparatedConcurrentCount = 0;
  let degenerateCombos = 0;

  if (classified.every((arr) => arr.length === 2)) {
    for (const cA of classified[0]) {
      for (const cB of classified[1]) {
        for (const cC of classified[2]) {
          const sepCount = (cA.separated ? 1 : 0) + (cB.separated ? 1 : 0) + (cC.separated ? 1 : 0);
          const isOdd = sepCount % 2 === 1;
          if (isOdd) oddSeparatedCount++;
          else evenSeparatedCount++;

          const res = tripleIntersection(
            C,
            g.A,
            cA.sol.tangencyPoint,
            g.B,
            cB.sol.tangencyPoint,
            g.C,
            cC.sol.tangencyPoint,
          );
          if (!res) {
            degenerateCombos++;
            continue;
          }
          const ok = res.spread < 1e-4;
          if (isOdd && ok) oddSeparatedConcurrentCount++;
          if (!isOdd && ok) evenSeparatedConcurrentCount++;
        }
      }
    }
  }

  return {
    found: true,
    isAcute: true,
    currentlyTouching: g.allTouching,
    exactTouchpoints: { Ap: pt(Ap), Bp: pt(Bp), Cp: pt(Cp) },
    exactConcurrencyP: pExact ? { point: pt(pExact.point), spread: r6(pExact.spread) } : null,
    exactConcurrent,
    cevaRatios: {
      BA_over_CA: r6(ratioA),
      CB_over_AB: r6(ratioB),
      AC_over_BC: r6(ratioC),
      product: r6(cevaProduct),
      errorFromOne: r6(Math.abs(cevaProduct - 1)),
    },
    cevaProductHolds,
    allEightCombinations: {
      oddSeparatedTotal: oddSeparatedCount,
      oddSeparatedConcurrent: oddSeparatedConcurrentCount,
      evenSeparatedTotal: evenSeparatedCount,
      evenSeparatedConcurrent: evenSeparatedConcurrentCount,
      degenerateCombos,
    },
    tolerance: TOLERANCE,
    note:
      "By trigonometric Ceva's theorem, (BA'/CA')·(CB'/AB')·(AC'/BC') = 1 for either tangent choice on each side, so AA', BB', CC' concur whenever an odd number of touchpoints (1 or 3) are separated from their opposite vertices.",
  };
}

/** Verify that HaA', HbB', HcC' concur at K on the Euler line, matching the pole formula across all 8 choices. */
function eulerLineCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid) {
    return {
      found: false,
      note: "Triangle ABC is collinear, so the Euler line and concurrency point K do not exist.",
    };
  }
  if (!g.isAcute || !g.targets[0] || !g.targets[1] || !g.targets[2] || !g.circleN || !g.H) {
    return {
      found: false,
      isAcute: g.isAcute,
      note: "Triangle ABC is not acute, so the three tangent circles do not all exist.",
    };
  }

  const O = g.circle.center;
  const R = g.circle.radius;
  const N = g.circleN.center;
  const H = g.H;
  const G = g.G;

  const [tA, tB, tC] = g.targets;
  const kExact = tripleIntersection(
    C,
    g.Ha,
    tA.tangencyPoint,
    g.Hb,
    tB.tangencyPoint,
    g.Hc,
    tC.tangencyPoint,
  );
  const kConcurrent = Boolean(kExact && kExact.spread < TOLERANCE);

  // Exact pole formula: K = O + [R^2 / (ON^2 + 3/4 R^2)] * (H - O).
  const onDist = C.distance(O, N);
  const scale = (R * R) / (onDist * onDist + 0.75 * R * R);
  const kFormula: Pt = {
    x: O.x + scale * (H.x - O.x),
    y: O.y + scale * (H.y - O.y),
  };

  const ohDist = C.distance(O, H);
  const equilateral = ohDist < 1e-4;
  const distanceToEulerLine = kExact
    ? equilateral
      ? C.distance(kExact.point, O)
      : distToLine(C, kExact.point, O, H)
    : null;
  const onEulerLine = distanceToEulerLine !== null && distanceToEulerLine < TOLERANCE;
  const formulaError = kExact ? C.distance(kExact.point, kFormula) : null;
  const matchesFormula = formulaError !== null && formulaError < TOLERANCE;

  // Verify that K is the exact same point for all 2^3 = 8 choices of internal tangent circles.
  const internalSols = g.solutions.map((sols) => sols.filter((sol) => sol.internal));
  let allEightMatchK = false;
  let maxDeviationAcrossEight = 0;
  let combosChecked = 0;

  if (kExact && internalSols.every((arr) => arr.length === 2)) {
    allEightMatchK = true;
    for (const sA of internalSols[0]) {
      for (const sB of internalSols[1]) {
        for (const sC of internalSols[2]) {
          combosChecked++;
          const res = tripleIntersection(
            C,
            g.Ha,
            sA.tangencyPoint,
            g.Hb,
            sB.tangencyPoint,
            g.Hc,
            sC.tangencyPoint,
          );
          if (!res) {
            allEightMatchK = false;
            continue;
          }
          const dev = Math.max(res.spread, C.distance(res.point, kExact.point));
          if (dev > maxDeviationAcrossEight) maxDeviationAcrossEight = dev;
          if (dev >= 1e-4) allEightMatchK = false;
        }
      }
    }
  }

  return {
    found: true,
    isAcute: true,
    equilateral,
    eulerPoints: { O: pt(O), G: pt(G), N: pt(N), H: pt(H) },
    exactConcurrencyK: kExact ? { point: pt(kExact.point), spread: r6(kExact.spread) } : null,
    kConcurrent,
    distanceToEulerLine: optNum(distanceToEulerLine),
    onEulerLine,
    formulaK: pt(kFormula),
    formulaScale: r6(scale),
    formulaError: optNum(formulaError),
    matchesFormula,
    allEightCombinationsShareK: allEightMatchK,
    combinationsChecked: combosChecked,
    maxDeviationAcrossEight: r6(maxDeviationAcrossEight),
    tolerance: TOLERANCE,
    note:
      "K is the pole of the radical axis of the circumcircle (O, R) and nine-point circle (N, R/2) with respect to the circumcircle: K = O + [R² / (ON² + ¾R²)]·(H − O). Every line HaA', HbB', HcC' passes through this same Euler-line point K for all 8 choices of tangent circles.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Place triangle ABC in the 400 by 300 viewBox (y down) and report its angles, altitude feet Ha/Hb/Hc, circumcircle, nine-point circle, the three adjustable circles through pairs of altitude feet, tangency points A'/B'/C', and concurrency points P and K. A, B, C are { x, y } inside 6..394 by 6..294; coefs is [cA, cB, cC]; snap: true jumps all three circles to exact tangency; showNames, showPremises, showExtra are booleans. Anything omitted is as the page opens.",
      args: '{ "snap": true, "showExtra": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    tangency_check: {
      describe:
        "Check whether triangle ABC is acute, whether each altitude foot lies inside the circumcircle, how close each of the three current circles is to internal tangency, and the exact analytical tangent circle targets along each perpendicular bisector. Accepts the same arguments as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return tangencyCheck(C, stateFromArgs(C, args));
      },
    },
    ceva_concurrency_check: {
      describe:
        "Verify on the exact tangent circles of an acute triangle ABC that lines AA', BB', CC' concur at P, that the Ceva ratio product (BA'/CA')·(CB'/AB')·(AC'/BC') equals 1, and that concurrency holds for all 4 odd-separated combinations out of the 8 tangent circle choices. Accepts the same arguments as picture.",
      args: '{ "snap": true }',
      run: (args) => {
        const C = core();
        return cevaConcurrencyCheck(C, stateFromArgs(C, args));
      },
    },
    euler_line_check: {
      describe:
        "Verify on the exact tangent circles of an acute triangle ABC that lines HaA', HbB', HcC' concur at K on the Euler line through O, G, N, H, that K matches the pole formula O + [R² / (ON² + ¾R²)]·(H − O), and that all 8 choices of tangent circles share the exact same point K. Accepts the same arguments as picture.",
      args: '{ "snap": true, "showExtra": true }',
      run: (args) => {
        const C = core();
        return eulerLineCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Touching Circles and Concurrency state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved Touching Circles and Concurrency position");
  const opening = C.start();
  const openingPicture =
    s.V.every((p, i) => p.x === opening.V[i].x && p.y === opening.V[i].y) &&
    s.coefs.every((c, i) => c === opening.coefs[i]) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    tangencyCheck: tangencyCheck(C, s),
    cevaConcurrencyCheck: cevaConcurrencyCheck(C, s),
    eulerLineCheck: eulerLineCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved corners A, B, C and circle coefficients are rebuilt with the same core the page draws with; if the triangle is obtuse or collinear, the checks report why the tangent circles do not all exist.",
  };
}
