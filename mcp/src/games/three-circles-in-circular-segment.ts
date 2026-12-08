/*
 * run_game_logic actions and saved-position reader for Three Circles in a
 * Circular Segment.
 *
 * The real core is three-circles-in-circular-segment/three-circles-in-circular-segment-core.js
 * (global ThreeCirclesInCircularSegmentCore), copied into src/generated/cores/
 * at build time. Every number reported here comes from it, in board units of
 * the page's 400 x 300 viewBox (O = (200, 150), R = 100, y down).
 * See _shared.ts for the module shape.
 *
 * The construction: triangle ABC is inscribed in O(R) with horizontal chord AB.
 * Drop altitude CK to line AB. Circle I(r) is the incircle of ABC, and circles
 * P(r1), Q(r2) are each tangent to AB, altitude CK, and circumcircle O(R).
 * When K lies on segment AB, both touch O(R) internally, r1 + r2 = 2r (a 1901
 * Fukushima sangaku), and I is the midpoint of PQ.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showHint: boolean;
};
type State = {
  A: Pt;
  B: Pt;
  C: Pt;
} & Flags;
type Incircle = { center: Pt; radius: number };
type MongrelCircle = {
  center: Pt;
  radius: number;
  signedRadius: number;
  internal: boolean;
};
type Facts = {
  O: Pt;
  R: number;
  A: Pt;
  B: Pt;
  C: Pt;
  K: Pt | null;
  degenerate: boolean;
  incircle: Incircle | null;
  circleL: MongrelCircle | null;
  circleR: MongrelCircle | null;
  U: Pt | null;
  V: Pt | null;
  W: Pt | null;
  S: Pt | null;
  T: Pt | null;
  touchL: Pt | null;
  touchR: Pt | null;
  kInside: boolean;
  bothInternal: boolean;
  sameSideOfDiam: boolean;
  midPQ: Pt | null;
  midpointError: number | null;
  isMidpoint: boolean;
  sumRadii: number | null;
  signedSumRadii: number | null;
  showWName: boolean;
};
type Core = {
  APPLET: {
    width: number;
    height: number;
    center: Pt;
    radius: number;
    startAlpha: number;
    hitRadius: number;
  };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  foot(p: Pt, a: Pt, b: Pt): Pt | null;
  extendLine(t: number, p: Pt, q: Pt): Pt;
  projectToCircle(p: Pt, fallback?: Pt): Pt;
  getIncircle(A: Pt, B: Pt, C: Pt): Incircle | null;
  getMongrelCircle(K: Pt, C: Pt, O: Pt, R: number, side: number): MongrelCircle | null;
  distance(a: Pt, b: Pt): number;
};

const VERTICES = ["A", "B", "C"] as const;
type VertexName = (typeof VERTICES)[number];
const FLAGS = ["showNames", "showHint"] as const;
const CIRCLE_TOL = 1e-4;
const TANGENCY_TOL = 1e-5;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeCirclesInCircularSegmentCore: Core }>)[
    "three-circles-in-circular-segment"
  ].ThreeCirclesInCircularSegmentCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const incircleView = (c: Incircle | null) =>
  c === null ? null : { center: pt(c.center), radius: r6(c.radius) };
const mongrelView = (c: MongrelCircle | null) =>
  c === null
    ? null
    : {
        center: pt(c.center),
        radius: r6(c.radius),
        signedRadius: r6(c.signedRadius),
        internal: c.internal,
      };

/** Validate a board point {x, y} with finite coordinates inside 0..width, 0..height. */
function point(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object {x,y}`);
  const keys = Object.keys(value);
  if (keys.length !== 2 || !keys.includes("x") || !keys.includes("y")) {
    throw new Error(`${label} must have exactly the fields x and y`);
  }
  const { x, y } = value;
  const { width, height } = C.APPLET;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    x > width ||
    y < 0 ||
    y > height
  ) {
    throw new Error(`${label} must be {x,y} with x in 0..${width} and y in 0..${height}`);
  }
  return { x, y };
}

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) {
    if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  }
  for (const k of allowed) {
    if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
  }
}

/** Rebuild the page's saved state, verifying A, B, C lie on O(R) and AB is horizontal. */
function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, [...VERTICES, ...FLAGS], label);
  const { center: O, radius: R } = C.APPLET;
  const A = point(C, source.A, `${label} A`);
  const B = point(C, source.B, `${label} B`);
  const Cv = point(C, source.C, `${label} C`);

  for (const [name, p] of [
    ["A", A],
    ["B", B],
    ["C", Cv],
  ] as const) {
    if (Math.abs(C.distance(p, O) - R) > CIRCLE_TOL) {
      throw new Error(`${label} ${name} must lie on circumcircle O(${R})`);
    }
  }
  if (Math.abs(A.y - B.y) > CIRCLE_TOL || Math.abs(A.x + B.x - 2 * O.x) > CIRCLE_TOL) {
    throw new Error(`${label} A and B must form a horizontal chord symmetric across x = ${O.x}`);
  }

  let s = C.start();
  s = C.withPoint(s, "A", A);
  s = C.withPoint(s, "C", Cv);
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") {
      throw new Error(`${label} ${flag} must be a boolean`);
    }
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening configuration; A, B, C and show flags may be replaced. */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed: readonly string[] = [...VERTICES, ...FLAGS, ...extraAllowed];
  for (const k of Object.keys(args)) {
    if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  }
  let s = C.start();
  const hasA = "A" in args;
  const hasB = "B" in args;
  if (hasA) {
    s = C.withPoint(s, "A", point(C, args.A, 'argument "A"'));
  }
  if (hasB) {
    const pB = point(C, args.B, 'argument "B"');
    const qB = C.projectToCircle(pB, s.B);
    if (hasA && C.distance(qB, s.B) > CIRCLE_TOL) {
      throw new Error('arguments "A" and "B" must form a horizontal chord symmetric across the vertical diameter');
    }
    s = C.withPoint(s, "B", pB);
  }
  if ("C" in args) {
    s = C.withPoint(s, "C", point(C, args.C, 'argument "C"'));
  }
  for (const flag of FLAGS) {
    if (flag in args) {
      if (typeof args[flag] !== "boolean") {
        throw new Error(`argument "${flag}" must be true or false`);
      }
      s = C.withFlag(s, flag, args[flag] as boolean);
    }
  }
  return s;
}

function shownFlags(s: State): Flags {
  return { showNames: s.showNames, showHint: s.showHint };
}

function describeStatus(g: Facts): string {
  if (g.degenerate || !g.incircle || !g.circleL || !g.circleR) {
    return "These points make a flat triangle, so there are no circles to compare.";
  }
  const fmt = (n: number) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1));
  const r = g.incircle.radius;
  const r1 = g.circleL.radius;
  const r2 = g.circleR.radius;
  if (g.kInside) {
    return (
      `r1 = ${fmt(r1)}, r2 = ${fmt(r2)}, and r = ${fmt(r)}: ` +
      `r1 + r2 = ${fmt(r1 + r2)} = 2r, and I is the exact midpoint of PQ.`
    );
  }
  if (g.isMidpoint) {
    return (
      `K lies outside AB: one circle crosses AB to touch the big circle externally, so ` +
      `|r1 - r2| = ${fmt(Math.abs(r1 - r2))} = 2r (r = ${fmt(r)}), and I is still the midpoint of PQ.`
    );
  }
  return (
    `K lies outside AB with C between AB and the diameter: ` +
    `r1 = ${fmt(r1)}, r2 = ${fmt(r2)}, r = ${fmt(r)}. Here P and Q belong to the opposite point where CK meets the circle, so I is not the midpoint of PQ.`
  );
}

/** Full geometry report from one core.compute(). */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    circumcircle: { center: pt(g.O), radius: r6(g.R) },
    vertices: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    altitudeFootK: pt(g.K),
    degenerate: g.degenerate,
    incircle: incircleView(g.incircle),
    circleP: mongrelView(g.circleL),
    circleQ: mongrelView(g.circleR),
    kInsideAB: g.kInside,
    bothInternal: g.bothInternal,
    sameSideOfDiameter: g.sameSideOfDiam,
    midpointOfPQ: pt(g.midPQ),
    midpointError: g.midpointError === null ? null : r6(g.midpointError),
    iIsMidpointOfPQ: g.isMidpoint,
    sumOfRadii: g.sumRadii === null ? null : r6(g.sumRadii),
    signedSumOfRadii: g.signedSumRadii === null ? null : r6(g.signedSumRadii),
    twiceInradius: g.incircle === null ? null : r6(2 * g.incircle.radius),
    hintPoints: g.degenerate
      ? null
      : {
          U: pt(g.U),
          V: pt(g.V),
          W: pt(g.W),
          S: pt(g.S),
          T: pt(g.T),
          touchL: pt(g.touchL),
          touchR: pt(g.touchR),
        },
    shown: shownFlags(s),
    says: describeStatus(g),
    note:
      "A, B, C lie on O(R) with horizontal chord AB and altitude foot K on line AB. Circles P and Q are tangent to AB, CK, and O(R).",
  };
}

/** Check the 1901 Fukushima sangaku identity (r1 + r2 = 2r and I = midpoint of PQ). */
function sangakuCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (
    g.degenerate ||
    !g.incircle ||
    !g.circleL ||
    !g.circleR ||
    g.sumRadii === null ||
    g.signedSumRadii === null ||
    g.midpointError === null
  ) {
    return {
      found: false,
      note: "The triangle is degenerate, so there are no circles to compare.",
    };
  }
  const twiceR = 2 * g.incircle.radius;
  const unsignedDiff = Math.abs(g.sumRadii - twiceR);
  const signedDiff = Math.abs(g.signedSumRadii - twiceR);
  const tol = 1e-5 * g.R;
  return {
    found: true,
    kInsideAB: g.kInside,
    bothInternal: g.bothInternal,
    inradius: r6(g.incircle.radius),
    twiceInradius: r6(twiceR),
    r1: r6(g.circleL.radius),
    r2: r6(g.circleR.radius),
    signedR1: r6(g.circleL.signedRadius),
    signedR2: r6(g.circleR.signedRadius),
    sumOfRadii: r6(g.sumRadii),
    signedSumOfRadii: r6(g.signedSumRadii),
    unsignedDifference: r6(unsignedDiff),
    signedDifference: r6(signedDiff),
    midpointError: r6(g.midpointError),
    unsignedSumEquals2r: unsignedDiff < tol,
    signedSumEquals2r: signedDiff < tol,
    iIsMidpointOfPQ: g.isMidpoint,
    note:
      "When K lies on segment AB, both circles touch O(R) internally and r1 + r2 = 2r with I = midpoint(PQ). Outside AB, the signed sum r1 + r2 = 2r and midpoint property continue to hold unless C lies between AB and the horizontal diameter.",
  };
}

/** Verify tangency of I(r), P(r1), and Q(r2) to their defining lines and circle. */
function tangenciesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (g.degenerate || !g.incircle || !g.circleL || !g.circleR || !g.K) {
    return {
      found: false,
      note: "The triangle is degenerate, so there are no circles to check.",
    };
  }
  const I = g.incircle.center;
  const r = g.incircle.radius;
  const fAB = C.foot(I, g.A, g.B);
  const fBC = C.foot(I, g.B, g.C);
  const fCA = C.foot(I, g.C, g.A);
  if (!fAB || !fBC || !fCA) {
    return {
      found: false,
      note: "A side of triangle ABC collapsed, so incircle tangencies cannot be measured.",
    };
  }

  const incircleResiduals = {
    toAB: r6(Math.abs(C.distance(I, fAB) - r)),
    toBC: r6(Math.abs(C.distance(I, fBC) - r)),
    toCA: r6(Math.abs(C.distance(I, fCA) - r)),
  };

  const checkMongrel = (m: MongrelCircle, K: Pt) => ({
    internal: m.internal,
    toAB: r6(Math.abs(Math.abs(m.center.y - K.y) - m.radius)),
    toCK: r6(Math.abs(Math.abs(m.center.x - K.x) - m.radius)),
    toCircumcircle: r6(Math.abs(C.distance(g.O, m.center) - (g.R - m.signedRadius))),
  });

  const circleP = checkMongrel(g.circleL, g.K);
  const circleQ = checkMongrel(g.circleR, g.K);
  const allResiduals = [
    incircleResiduals.toAB,
    incircleResiduals.toBC,
    incircleResiduals.toCA,
    circleP.toAB,
    circleP.toCK,
    circleP.toCircumcircle,
    circleQ.toAB,
    circleQ.toCK,
    circleQ.toCircumcircle,
  ];
  return {
    found: true,
    incircle: incircleResiduals,
    circleP,
    circleQ,
    maxResidual: r6(Math.max(...allResiduals)),
    allTangent: allResiduals.every((d) => d < TANGENCY_TOL),
    note:
      "Checks I(r) against sides AB, BC, CA and each side circle against horizontal line AB, vertical altitude CK, and circumcircle O(R).",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Circles in a Circular Segment on the 400 by 300 board (O = (200, 150), R = 100, y down) and report triangle ABC, altitude foot K, incircle I(r), side circles P(r1) and Q(r2), midpoint check, and hint points. A, B, C are {x,y} board points (projected onto O(R), with A and B mirrored horizontally); showNames and showHint are booleans.",
      args: '{ "C": { "x": 160, "y": 58 }, "showHint": true }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    drag: {
      describe:
        "Drag one handle (A, B, or C) to a target board point {x,y}; the core projects it onto O(R) and mirrors the other endpoint of AB when dragging A or B. Optional A, B, C and show flags set the starting diagram before the drag.",
      args: '{ "handle": "A", "to": { "x": 120, "y": 210 } }',
      run: (args) => {
        const C = core();
        const base = stateFromArgs(C, args, ["handle", "to"]);
        const handle = args.handle;
        if (handle !== "A" && handle !== "B" && handle !== "C") {
          throw new Error('argument "handle" must be "A", "B", or "C"');
        }
        const to = point(C, args.to, 'argument "to"');
        const next = C.withPoint(base, handle, to);
        const mirroredHandle: VertexName | null =
          handle === "A" ? "B" : handle === "B" ? "A" : null;
        return {
          handle,
          placedAt: pt(next[handle]),
          mirroredHandle,
          mirroredAt: mirroredHandle ? pt(next[mirroredHandle]) : null,
          before: report(C, base),
          after: report(C, next),
        };
      },
    },
    sangaku_check: {
      describe:
        "Check the 1901 Fukushima sangaku identities on the core: whether r1 + r2 = 2r (unsigned when K is on AB, signed when K is outside) and whether I is the midpoint of PQ. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return sangakuCheck(C, stateFromArgs(C, args));
      },
    },
    tangencies: {
      describe:
        "Measure tangency residuals for incircle I(r) against sides AB, BC, CA and for side circles P(r1) and Q(r2) against AB, CK, and circumcircle O(R). Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return tangenciesCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Three Circles in a Circular Segment state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved Three Circles in a Circular Segment position");
  const opening = C.start();
  const openingPicture =
    VERTICES.every((name) => C.distance(s[name], opening[name]) < 1e-6) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    sangakuCheck: sangakuCheck(C, s),
    tangenciesCheck: tangenciesCheck(C, s),
    note:
      "A geometric demo to explore, with no win or loss. The saved configuration is rebuilt with the same core the page draws with; when A, B, C collapse to a flat triangle, the checks report that there are no circles to compare.",
  };
}
