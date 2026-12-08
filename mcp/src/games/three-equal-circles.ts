/*
 * run_game_logic actions and saved-position reader for Three Equal Circles.
 *
 * The real core is three-equal-circles/three-equal-circles-core.js (global
 * ThreeEqualCirclesCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it, in board units of the page's
 * 400 x 300 viewBox, y down. See _shared.ts for the module shape.
 *
 * The construction: for triangle ABC with incenter I and inradius r, invert
 * the three side lines AB, BC, AC and the circumcircle in the incircle. Each
 * side line is tangent to the incircle at C', A', B' respectively, so it
 * inverts to a circle with diameter IC', IA', IB' — three equal circles of
 * radius r/2 meeting at I. Their second intersections A*, B*, C* are the
 * inverses of A, B, C (and the midpoints of the intouch triangle A'B'C').
 * By Euler's formula OI^2 = R^2 - 2Rr, the circumcircle inverts to the
 * nine-point circle of A'B'C' through A*, B*, C*, also of radius r/2.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showSideInversion: boolean;
  showCircleInversion: boolean;
};
type State = { V: Pt[] } & Flags;
type Circle = { center: Pt; radius: number };
type Incircle = Circle & { touch: Pt[] };
type Euler = { oi: number; R: number; r: number; lhs: number; rhs: number };
type Facts = {
  A: Pt; B: Pt; C: Pt;
  valid: boolean;
  incircle: Incircle | null;
  circumcircle: Circle | null;
  sideCircles: (Circle | null)[];
  circumInverse: Circle | null;
  vertexInverses: (Pt | null)[];
  euler: Euler | null;
};
type Core = {
  APPLET: { width: number; height: number; hitRadius: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  distance(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
};

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = ["showNames", "showSideInversion", "showCircleInversion"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { ThreeEqualCirclesCore: Core }>)["three-equal-circles"]
    .ThreeEqualCirclesCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt | null): Pt | null => (p === null ? null : { x: r6(p.x), y: r6(p.y) });
const circle = (c: Circle | null): { center: Pt | null; radius: number } | null =>
  (c === null ? null : { center: pt(c.center), radius: r6(c.radius) });

/** The page only lets a corner land inside its canvas, with the core's 4-unit margin. */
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
      `${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`,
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
  exactFields(source, ["V", ...FLAGS], label);
  if (!Array.isArray(source.V) || source.V.length !== 3) {
    throw new Error(`${label} V must be an array of three points`);
  }
  let s = C.start();
  for (let i = 0; i < 3; i++) s = C.withPoint(s, CORNERS[i], point(C, source.V[i], `${label} V[${i}]`));
  for (const flag of FLAGS) {
    if (typeof source[flag] !== "boolean") throw new Error(`${label} ${flag} must be a boolean`);
    s = C.withFlag(s, flag, source[flag] as boolean);
  }
  return s;
}

/** Tool arguments start from the opening triangle; any of A, B, C and the flags may be replaced. */
function stateFromArgs(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) {
    if (!(CORNERS as readonly string[]).includes(k) && !(FLAGS as readonly string[]).includes(k)) {
      throw new Error(`unknown argument "${k}"`);
    }
  }
  let s = C.start();
  for (const name of CORNERS) {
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
    showSideInversion: s.showSideInversion,
    showCircleInversion: s.showCircleInversion,
  };
}

/** The whole picture from one compute(); null means the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    valid: g.valid,
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    incircle: circle(g.incircle),
    touchPoints: g.incircle
      ? { Aprime: pt(g.incircle.touch[0]), Bprime: pt(g.incircle.touch[1]), Cprime: pt(g.incircle.touch[2]) }
      : null,
    circumcircle: circle(g.circumcircle),
    sideCircles: {
      AB: circle(g.sideCircles[0]),
      BC: circle(g.sideCircles[1]),
      AC: circle(g.sideCircles[2]),
    },
    circumInverse: circle(g.circumInverse),
    vertexInverses: {
      Astar: pt(g.vertexInverses[0]),
      Bstar: pt(g.vertexInverses[1]),
      Cstar: pt(g.vertexInverses[2]),
    },
    halfInradius: g.incircle ? r6(g.incircle.radius / 2) : null,
    shown: shownFlags(s),
    note:
      "Inverting the side lines AB, BC, AC and the circumcircle in the incircle (center I, radius r) produces four circles of equal radius r/2. The three side-line circles meet at I, and their second intersections A*, B*, C* lie on the inverted circumcircle.",
  };
}

/** Check that all four inverted circles have radius r / 2. */
function equalRadiiCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.incircle || !g.circumInverse || g.sideCircles.some((c) => !c)) {
    return { found: false, note: "The triangle is flat, so there is no incircle or inverted circles to compare." };
  }
  const [ab, bc, ac] = g.sideCircles as [Circle, Circle, Circle];
  const expected = g.incircle.radius / 2;
  const maxDiff = Math.max(
    Math.abs(ab.radius - expected),
    Math.abs(bc.radius - expected),
    Math.abs(ac.radius - expected),
    Math.abs(g.circumInverse.radius - expected),
  );
  const tolerance = 1e-6 * Math.max(1, g.incircle.radius);
  return {
    found: true,
    inradius: r6(g.incircle.radius),
    expectedRadius: r6(expected),
    sideCircleRadii: { AB: r6(ab.radius), BC: r6(bc.radius), AC: r6(ac.radius) },
    circumInverseRadius: r6(g.circumInverse.radius),
    maxDifference: r6(maxDiff),
    tolerance: r6(tolerance),
    allEqualHalfInradius: maxDiff < tolerance,
    note:
      "Each side line is tangent to the incircle at distance r from I, so its inverse has diameter r and radius r/2; the circumcircle's inverse has the same radius r/2.",
  };
}

/** Check that A*, B*, C* are the midpoints of A'B'C' and lie on the inverted circumcircle. */
function vertexInversesCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (
    !g.valid ||
    !g.incircle ||
    !g.circumInverse ||
    g.incircle.touch.length !== 3 ||
    g.vertexInverses.some((v) => !v)
  ) {
    return {
      found: false,
      note: "The triangle is flat, so there are no vertex inverses or intouch midpoints to compare.",
    };
  }
  const [Ap, Bp, Cp] = g.incircle.touch;
  const [As, Bs, Cs] = g.vertexInverses as [Pt, Pt, Pt];
  const midBC = C.midpoint(Bp, Cp);
  const midAC = C.midpoint(Ap, Cp);
  const midAB = C.midpoint(Ap, Bp);
  const gaps = [C.distance(As, midBC), C.distance(Bs, midAC), C.distance(Cs, midAB)];
  const invCenter = g.circumInverse.center;
  const invRadius = g.circumInverse.radius;
  const fromCenter = [C.distance(invCenter, As), C.distance(invCenter, Bs), C.distance(invCenter, Cs)];
  const tolerance = 1e-6 * Math.max(1, g.incircle.radius);
  return {
    found: true,
    vertexInverses: { Astar: pt(As), Bstar: pt(Bs), Cstar: pt(Cs) },
    intouchMidpoints: { BprimeCprime: pt(midBC), AprimeCprime: pt(midAC), AprimeBprime: pt(midAB) },
    midpointGaps: { Astar: r6(gaps[0]), Bstar: r6(gaps[1]), Cstar: r6(gaps[2]) },
    distancesFromCircumInverseCenter: {
      Astar: r6(fromCenter[0]),
      Bstar: r6(fromCenter[1]),
      Cstar: r6(fromCenter[2]),
    },
    circumInverseRadius: r6(invRadius),
    tolerance: r6(tolerance),
    inversesAreMidpoints: gaps.every((d) => d < tolerance),
    allOnCircumInverse: fromCenter.every((d) => Math.abs(d - invRadius) < tolerance),
    note:
      "A*, B*, C* are the inverses of A, B, C in the incircle, which coincide with the midpoints of the intouch triangle A'B'C' and lie on its nine-point circle (the inverse of the circumcircle).",
  };
}

/** Check Euler's formula OI^2 = R^2 - 2Rr from the core's compute() output. */
function eulerCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.valid || !g.euler) {
    return { found: false, note: "The triangle is flat, so there is no circumcircle or incircle to test Euler's formula." };
  }
  const { oi, R, r, lhs, rhs } = g.euler;
  const difference = Math.abs(lhs - rhs);
  const tolerance = 1e-5 * Math.max(1, R * R);
  return {
    found: true,
    OI: r6(oi),
    circumradiusR: r6(R),
    inradiusR: r6(r),
    OI2: r6(lhs),
    R2Minus2Rr: r6(rhs),
    difference: r6(difference),
    tolerance: r6(tolerance),
    holds: difference < tolerance,
    note:
      "By Euler's theorem OI^2 = R^2 - 2Rr, so the power of I with respect to the circumcircle is OI^2 - R^2 = -2Rr, giving inversion scale |r^2 / (-2Rr)| = r / (2R) and inverse radius r/2.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Three Equal Circles' triangle on the page's 400 by 300 board (y down) and report its incircle, touchpoints A', B', C', circumcircle, the three inverted side-line circles, the inverted circumcircle and the vertex inverses A*, B*, C*. A, B, C are {x,y} points inside the board; the three show flags are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 120, "y": 40 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    equal_radii: {
      describe:
        "Measure the radii of all three inverted side-line circles and the inverted circumcircle with the real core and check that all four equal half the inradius r/2. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return equalRadiiCheck(C, stateFromArgs(C, args));
      },
    },
    vertex_inverses: {
      describe:
        "Check with the core that the vertex inverses A*, B*, C* coincide with the midpoints of the intouch triangle A'B'C' and lie on the inverted circumcircle. Accepts the same A, B, C and show flags as picture.",
      args: '{ "A": { "x": 120, "y": 40 } }',
      run: (args) => {
        const C = core();
        return vertexInversesCheck(C, stateFromArgs(C, args));
      },
    },
    euler_formula: {
      describe:
        "Evaluate Euler's theorem OI^2 = R^2 - 2Rr with the real core to verify why the circumcircle inverts to a circle of radius r/2. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return eulerCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Three Equal Circles state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Three Equal Circles position");
  const opening = C.start();
  const openingPicture =
    CORNERS.every((_, i) => s.V[i].x === opening.V[i].x && s.V[i].y === opening.V[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    equalRadiiCheck: equalRadiiCheck(C, s),
    vertexInversesCheck: vertexInversesCheck(C, s),
    eulerCheck: eulerCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved triangle is rebuilt with the same core the page draws with; a flat triangle leaves no incircle or circumcircle and the checks report that they found nothing.",
  };
}
