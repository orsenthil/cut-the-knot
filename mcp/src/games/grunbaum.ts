/*
 * run_game_logic actions and saved-position reader for Grunbaum.
 *
 * Everything is computed with the game's real core
 * (grunbaum/grunbaum-core.js, copied into src/generated/cores/ at build time
 * as cores["grunbaum"]). An equilateral triangle has corners A (top), B
 * (lower right) and C (lower left); a red point slides along AB and sets a
 * parameter t (0 at B, 1 at A). Six red points are then built from the corners
 * with barycentric weights (t, 1-t) in every order and joined into a closed
 * path: two on each side, one at each parameter. The key ideas the core
 * computes are that the six edges are three of length t*side and three of
 * (1-t)*side, so the perimeter is always the triangle's, that t and 1-t name
 * the same six points in the opposite order, and that at t = 1/2 the corners
 * collapse in pairs onto the side midpoints, making the path the medial
 * triangle walked twice. Board coordinates are the page's: x to the right, y
 * downwards. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface GrunbaumState {
  width: number;
  height: number;
  t: number;
  explored: boolean;
}

interface Measure {
  vertices: Pt[];
  A: Pt; B: Pt; C: Pt;
  point: Pt;
  path: Pt[];
  side: number;
  perimeter: number;
  distinctCorners: number;
  radius: number;
}

interface GrunbaumCoreType {
  THETA: number;
  START_T: number;
  HIT_RADIUS: number;
  clamp(v: number, lo: number, hi: number): number;
  lerp(a: Pt, b: Pt, t: number): Pt;
  vertices(width: number, height: number): Pt[];
  bary(p: Pt[], a: number, b: number, c: number): Pt;
  redPath(p: Pt[], t: number): Pt[];
  parameterFor(p: Pt[], point: Pt): number;
  eligible(state: GrunbaumState, point: Pt): boolean;
  start(options?: { width?: number; height?: number; t?: number }): GrunbaumState;
  setT(state: GrunbaumState, t: number): GrunbaumState;
  dragTo(state: GrunbaumState, point: Pt): GrunbaumState;
  measure(state: GrunbaumState): Measure;
  position(state: GrunbaumState): Json;
  result(state: GrunbaumState): string | null;
  gcd(a: number, b: number): number;
  starPolygon(n: number, d: number): { n: number; d: number; gcd: number; distinct: number; points: Pt[] };
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): GrunbaumCoreType => {
  const entry = (cores as unknown as Record<string, { GrunbaumCore: GrunbaumCoreType } | undefined>)["grunbaum"];
  if (!entry?.GrunbaumCore) {
    throw new Error(
      'the generated cores have no "grunbaum" entry yet: add ' +
      '"grunbaum/grunbaum-core.js": ["GrunbaumCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.GrunbaumCore;
};

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const MAX = 1e6;
const CLOSE = 1e-6;

/** The side each of the six corners lies on, in redPath's order. */
const SIDES = ["AB", "AC", "BC", "AB", "AC", "BC"];

/**
 * Everything the core and the page's identities say about one position:
 * the triangle, the red point, the six path corners with their side, weights
 * and coincident partner, the edge lengths and the perimeter invariant.
 */
function reading(C: GrunbaumCoreType, s: GrunbaumState) {
  const m = C.measure(s);
  const t = s.t;
  const u = 1 - t;
  const weights = [[t, u, 0], [t, 0, u], [0, t, u], [u, t, 0], [u, 0, t], [0, u, t]];
  const six = m.path.slice(0, 6);
  const near = 1e-9 * Math.max(1, m.side);
  const partner = (i: number): number | null => {
    for (let j = 0; j < 6; j++) if (j !== i && gap(six[j], six[i]) < near) return j;
    return null;
  };
  const midpoints = [C.lerp(m.A, m.B, 0.5), C.lerp(m.B, m.C, 0.5), C.lerp(m.C, m.A, 0.5)];
  const onMidpoints = six.every((p) => midpoints.some((q) => gap(p, q) < near));
  return {
    size: { width: s.width, height: s.height },
    t: r6(t),
    mirrorT: r6(u),
    gluedPoint: pt(m.point),
    gluedPointOn: "AB",
    distancesFromEnds: { fromB: r6(t * m.side), fromA: r6(u * m.side) },
    triangle: { A: pt(m.A), B: pt(m.B), C: pt(m.C), side: r6(m.side), radius: r6(m.radius) },
    corners: six.map((p, i) => ({
      index: i,
      at: pt(p),
      side: SIDES[i],
      weights: weights[i].map(r6),
      partner: partner(i),
    })),
    edgeLengths: six.map((p, i) => r6(gap(p, six[(i + 1) % 6]))),
    perimeter: r6(m.perimeter),
    trianglePerimeter: r6(3 * m.side),
    perimeterMatchesTriangle: Math.abs(m.perimeter - 3 * m.side) <= CLOSE * Math.max(1, m.side),
    distinctCorners: m.distinctCorners,
    atMidpoint: Math.abs(t - 0.5) < 1e-9,
    medialTriangle: onMidpoints,
  };
}

const NOTE =
  "t is the red point's place on side AB (0 at B, 1 at A); the same six corners are named by 1-t in the opposite order. " +
  "Each corner lies on its named side with barycentric weights on (A, B, C), and partner is the corner it coincides with. " +
  "The six edges are three of length t*side and three of (1-t)*side, so the perimeter is always the triangle's. " +
  "This is a demo with nothing to win or lose: it counts as done once the point has moved.";

function startState(C: GrunbaumCoreType, args: Json): GrunbaumState {
  const t = num(args, "t", C.START_T);
  if (!(t >= 0 && t <= 1)) {
    throw new Error(`argument "t" must be from 0 to 1, got ${JSON.stringify(args.t)}`);
  }
  const size = (key: string): number | undefined => {
    if (args[key] === undefined || args[key] === null) return undefined;
    const v = num(args, key);
    if (!(v > 0) || v > 10000) {
      throw new Error(`argument "${key}" must be a positive board size, got ${JSON.stringify(args[key])}`);
    }
    return v;
  };
  const width = size("width");
  const height = size("height");
  return C.start({ width, height, t });
}

export function actions(): GameActions {
  return {
    slide_point: {
      describe:
        "Slide the red point along side AB to parameter `t` (0 at B, 1 at A) on a fresh board (default 400 by 250, or give `width` and `height`) and measure it with the core. Returns the triangle, the red point and its distances from the ends, the six corners of the closed red path with their side, barycentric weights and coincident partner, the six edge lengths, and the perimeter with the triangle's.",
      args: '{ "t": 0.5 }',
      run: (args) => {
        const C = core();
        return { ...reading(C, startState(C, args)), note: NOTE };
      },
    },

    medial_triangle: {
      describe:
        "Set t = 1/2 and show that the six red corners collapse in pairs onto the three side midpoints: the path is the medial triangle walked twice, with three distinct corners and still the outer triangle's perimeter. Optional `width` and `height` choose the board.",
      args: '{}',
      run: (args) => {
        const C = core();
        const s = startState(C, { ...args, t: 0.5 });
        return {
          ...reading(C, s),
          note:
            "At t = 1/2 each corner equals its partner, so the six corners are the three midpoints twice and the path is the medial triangle walked twice. " +
            "Its perimeter is the outer triangle's, and its side is half the outer side.",
        };
      },
    },
  };
}

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !(Math.abs(v.x) <= MAX) || !(Math.abs(v.y) <= MAX)) {
    throw new Error(`saved Grunbaum position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

function savedPoints(v: unknown, what: string, count: number): Pt[] {
  if (!Array.isArray(v) || v.length !== count) {
    throw new Error(`saved Grunbaum position: ${what} must be an array of ${count} points, got ${JSON.stringify(v)}`);
  }
  return v.map((p, i) => savedPt(p, `${what}[${i}]`));
}

function savedSize(v: unknown, key: string): number {
  if (typeof v !== "number" || !Number.isFinite(v) || !(v > 0) || v > MAX) {
    throw new Error(`saved Grunbaum position: "${key}" must be a positive board size, got ${JSON.stringify(v)}`);
  }
  return v;
}

/** Rebuild the state the page saved, refusing anything the core could not have made. */
function savedState(C: GrunbaumCoreType, state: Json): { s: GrunbaumState; m: Measure } {
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved Grunbaum position: ${why}`);
  };
  const width = savedSize(state.width, "width");
  const height = savedSize(state.height, "height");
  const t = state.t;
  if (typeof t !== "number" || !(t >= 0 && t <= 1)) {
    bad(`"t" must be a number from 0 to 1, got ${JSON.stringify(t)}`);
  }
  let explored: boolean;
  if (state.explored === undefined) {
    explored = Math.abs(t - C.START_T) > 1e-9;
  } else if (typeof state.explored === "boolean") {
    explored = state.explored;
  } else {
    bad(`"explored" must be true or false when given, got ${JSON.stringify(state.explored)}`);
  }
  const s: GrunbaumState = { width, height, t, explored };
  const m = C.measure(s);

  const point = savedPt(state.point, '"point"');
  if (gap(point, m.point) > CLOSE) {
    bad(`"point" ${JSON.stringify(point)} is not the red point at t = ${t}`);
  }
  const triangle = savedPoints(state.triangle, '"triangle"', 3);
  triangle.forEach((p, i) => {
    if (gap(p, m.vertices[i]) > CLOSE) {
      bad(`"triangle"[${i}] is not corner ${"ABC"[i]} for a ${width} by ${height} board`);
    }
  });
  const path = savedPoints(state.path, '"path"', 6);
  path.forEach((p, i) => {
    if (gap(p, m.path[i]) > CLOSE) bad(`"path"[${i}] is not the core's corner ${i} at t = ${t}`);
  });
  const perimeter = state.perimeter;
  if (typeof perimeter !== "number" || !Number.isFinite(perimeter) || perimeter < 0 ||
      Math.abs(perimeter - m.perimeter) > CLOSE + 1e-9 * m.perimeter) {
    bad(`"perimeter" must be the path's perimeter ${m.perimeter}, got ${JSON.stringify(perimeter)}`);
  }
  const distinct = state.distinctCorners;
  if (!Number.isInteger(distinct) || distinct !== m.distinctCorners) {
    bad(`"distinctCorners" must be ${m.distinctCorners}, got ${JSON.stringify(distinct)}`);
  }
  return { s, m };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Grunbaum state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Grunbaum position must be an object with width, height, t, point, triangle, path, perimeter and distinctCorners");
  }
  const C = core();
  const { s } = savedState(C, state);
  const result = C.result(s);
  return {
    valid: true,
    ...reading(C, s),
    result,
    finished: result === "done",
    note:
      NOTE +
      ' The saved position does not keep the applet\'s explored flag, so it is taken from a saved boolean "explored" when there is one, and otherwise as true exactly when t differs from the starting 0.3.',
  };
}
