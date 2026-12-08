/*
 * run_game_logic actions and saved-position reader for Thebault 4.
 *
 * The real core is thebault-4/thebault-4-core.js (global Thebault4Core),
 * copied into src/generated/cores/ at build time. Every number reported here
 * comes from it, in board units of the page's 400 x 300 viewBox, y down.
 * See _shared.ts for the module shape.
 *
 * The construction: drop the three altitudes of ABC; their feet A', B', C'
 * form the orthic triangle. The three corner triangles AB'C', A'BC', A'B'C
 * are scaled copies of ABC, and the applet draws the Euler line of each one.
 * The core crosses the lines pairwise and averages the three intersections at
 * P; it also builds the nine-point circle through A', B', C'. The largest of
 * PA', PB', PC' is the sum of the other two.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Flags = {
  showNames: boolean;
  showAltitudes: boolean;
  showCircle: boolean;
  showOrthocenters: boolean;
  showCircumcenters: boolean;
};
type State = { V: Pt[] } & Flags;
type Circle = { center: Pt; radius: number };
type Line = { p: Pt; q: Pt };
type Facts = {
  A: Pt; B: Pt; C: Pt;
  feet: (Pt | null)[];
  H: (Pt | null)[];
  O: (Pt | null)[];
  lines: (Line | null)[];
  i01: Pt | null;
  i12: Pt | null;
  i20: Pt | null;
  P: Pt | null;
  nine: Circle | null;
  circles: (Circle | null)[];
  distances: number[] | null;
  longest: number | null;
  sumsToLongest: boolean | null;
  scale: number;
};
type Core = {
  APPLET: { width: number; height: number; margin: number };
  start(): State;
  withPoint(state: State, name: string, p: Pt): State;
  withFlag(state: State, flag: string, on: boolean): State;
  compute(state: State): Facts;
  foot(p: Pt, q: Pt, r: Pt): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  distance(a: Pt, b: Pt): number;
};

const CORNERS = ["A", "B", "C"] as const;
const FLAGS = [
  "showNames", "showAltitudes", "showCircle", "showOrthocenters", "showCircumcenters",
] as const;
const FEET = ["PA'", "PB'", "PC'"] as const;

const core = (): Core =>
  (cores as unknown as Record<string, { Thebault4Core: Core }>)["thebault-4"].Thebault4Core;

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
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
      x < margin || x > width - margin || y < margin || y > height - margin) {
    throw new Error(`${label} must be {x,y} with x in ${margin}..${width - margin} and y in ${margin}..${height - margin}`);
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
    showAltitudes: s.showAltitudes,
    showCircle: s.showCircle,
    showOrthocenters: s.showOrthocenters,
    showCircumcenters: s.showCircumcenters,
  };
}

function distances(g: Facts): { "PA'": number; "PB'": number; "PC'": number } | null {
  if (!g.distances) return null;
  return { "PA'": r6(g.distances[0]), "PB'": r6(g.distances[1]), "PC'": r6(g.distances[2]) };
}

/** The whole picture from one compute(); null means the applet drew nothing there. */
function report(C: Core, s: State) {
  const g = C.compute(s);
  return {
    corners: { A: pt(g.A), B: pt(g.B), C: pt(g.C) },
    altitudeFeet: { Aprime: pt(g.feet[0]), Bprime: pt(g.feet[1]), Cprime: pt(g.feet[2]) },
    orthocenters: g.H.map(pt),
    circumcenters: g.O.map(pt),
    eulerLines: g.lines.map((l) => (l ? { from: pt(l.p), to: pt(l.q) } : null)),
    meetingPointP: pt(g.P),
    ninePointCircle: circle(g.nine),
    cornerTriangleCircles: g.circles.map(circle),
    distancesToFeet: distances(g),
    longestDistance: g.longest === null ? null : FEET[g.longest],
    longestEqualsSumOfOtherTwo: g.sumsToLongest,
    shown: shownFlags(s),
    note:
      "The three corner triangles are AB'C', A'BC' and A'B'C. Their orthocenters and circumcenters come from the core, which joins each H to its O to draw that triangle's Euler line.",
  };
}

/** Pairwise crossings of the Euler lines, and how far P is from each line. */
function eulerCheck(C: Core, s: State) {
  const g = C.compute(s);
  const P = g.P;
  const crossings = [g.i01, g.i12, g.i20];
  if (!P || crossings.some((p) => !p) || g.lines.some((l) => !l)) {
    return { found: false, note: "A corner triangle collapsed, so there is no full set of Euler lines to cross." };
  }
  const [a, b, c] = crossings as Pt[];
  const spread = Math.max(C.distance(a, b), C.distance(b, c), C.distance(c, a));
  const offsets = (g.lines as Line[]).map((l) => {
    const f = C.foot(P, l.p, l.q);
    return f ? C.distance(P, f) : Infinity;
  });
  const tolerance = 1e-6 * Math.max(1, g.scale);
  return {
    found: true,
    meetingPointP: pt(P),
    pairwiseIntersections: { i01: pt(a), i12: pt(b), i20: pt(c) },
    maxGapBetweenIntersections: r6(spread),
    offsetsFromPToEulerLines: offsets.map(r6),
    tolerance: r6(tolerance),
    concurrent: spread < tolerance && offsets.every((d) => d < tolerance),
    note:
      "The core crosses each pair of Euler lines and averages the three intersections to get P; this check measures the gap between those crossings and P's distance to each line.",
  };
}

/** The nine-point circle through A', B', C', with P on it. */
function circleCheck(C: Core, s: State) {
  const g = C.compute(s);
  const nine = g.nine, P = g.P;
  if (!nine || !P || g.feet.some((f) => !f)) {
    return { found: false, note: "A corner triangle collapsed, so there is no nine-point circle to measure." };
  }
  const feet = g.feet as Pt[];
  const fromCenter = feet.map((f) => C.distance(nine.center, f));
  const pDistance = C.distance(nine.center, P);
  const tolerance = 1e-6 * Math.max(1, g.scale);
  return {
    found: true,
    ninePointCircle: circle(nine),
    distancesFromCenterToFeet: fromCenter.map(r6),
    distanceFromCenterToP: r6(pDistance),
    tolerance: r6(tolerance),
    allOnCircle:
      fromCenter.every((d) => Math.abs(d - nine.radius) < tolerance) &&
      Math.abs(pDistance - nine.radius) < tolerance,
    note:
      "The core's circle comes from the three altitude feet; the applet's GetCircle averages the three distances from its centre, and P lies on that same circle.",
  };
}

/** Of PA', PB', PC', the longest equals the sum of the other two. */
function lengthsCheck(C: Core, s: State) {
  const g = C.compute(s);
  if (!g.distances || g.longest === null || g.sumsToLongest === null) {
    return { found: false, note: "There is no meeting point P to measure from." };
  }
  const ds = g.distances, longestIndex = g.longest, sums = g.sumsToLongest;
  const longest = ds[longestIndex];
  const others = ds.filter((_, i) => i !== longestIndex);
  const sum = others[0] + others[1];
  const difference = Math.abs(longest - sum);
  return {
    found: true,
    distancesToFeet: distances(g),
    longestDistance: FEET[longestIndex],
    longestValue: r6(longest),
    sumOfOtherTwo: r6(sum),
    difference: r6(difference),
    holds: sums && difference < 1e-6 * Math.max(1, g.scale),
    note:
      "Which foot is farthest changes with the triangle; the core measures PA', PB' and PC' from P and compares the longest with the other two added.",
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build Thebault 4's triangle on the page's 400 by 300 board (y down) and report the altitude feet A', B', C', the orthocenters and circumcenters of the three corner triangles, the three Euler lines, their meeting point P, the circles and the distances from P to the feet. A, B, C are {x,y} points inside the board; the five show flags are booleans. Anything omitted is as the page opens.",
      args: '{ "A": { "x": 44, "y": 270 } }',
      run: (args) => {
        const C = core();
        return report(C, stateFromArgs(C, args));
      },
    },
    euler_concurrence: {
      describe:
        "Cross the three Euler lines of the corner triangles with the real core and check that their pairwise intersections agree with P and that P lies on each line. Accepts the same A, B, C and show flags as picture.",
      args: '{ "C": { "x": 200, "y": 170 } }',
      run: (args) => {
        const C = core();
        return eulerCheck(C, stateFromArgs(C, args));
      },
    },
    nine_point_circle: {
      describe:
        "Measure the core's nine-point circle through the three altitude feet and check that P lies on it. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return circleCheck(C, stateFromArgs(C, args));
      },
    },
    foot_lengths: {
      describe:
        "Measure PA', PB' and PC' with the core and check which is longest and whether it equals the other two added. Accepts the same A, B, C and show flags as picture.",
      args: "{}",
      run: (args) => {
        const C = core();
        return lengthsCheck(C, stateFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Thebault 4 state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Thebault 4 position");
  const opening = C.start();
  const openingPicture =
    CORNERS.every((name, i) => s.V[i].x === opening.V[i].x && s.V[i].y === opening.V[i].y) &&
    FLAGS.every((flag) => s[flag] === opening[flag]);
  return {
    stateVersion,
    kind: "demo",
    openingPicture,
    ...report(C, s),
    eulerLinesCheck: eulerCheck(C, s),
    ninePointCheck: circleCheck(C, s),
    lengthsCheck: lengthsCheck(C, s),
    note:
      "A picture to explore, with no win or loss. The saved triangle is rebuilt with the same core the page draws with; a right or flat triangle leaves one corner triangle collapsed and the checks report that they found nothing.",
  };
}
