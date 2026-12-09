/*
 * run_game_logic actions and saved-position reader for Triangulation Dual.
 *
 * The real core is triangulation-dual/triangulation-dual-core.js (global
 * TriangulationDualCore), copied into src/generated/cores/ at build time.
 * Every number reported here comes from it: the drawing rules (addDiagonal,
 * fullTest), the triangulation and its dual (triangulate) and the polygon
 * tests. Corners are in the page's 460 x 340 board, y down, whole pixels.
 * See _shared.ts for the module shape.
 *
 * Position: { n, pts: [{x, y} x n], drawn: [[a, b], ...] }, a < b in every
 * drawn diagonal, in the order the player drew them. Corners can be dragged
 * after diagonals are drawn, so a saved picture may be invalid (a crossing,
 * a diagonal that fell outside); the reader reports that instead of failing.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type State = { n: number; pts: Pt[]; drawn: number[][] };
type Test = { ok: boolean; alarm: Pt | null; bad: number; message: string | null };
type Tri = {
  triangles: number[][];
  colors: number[];
  dual: number[][];
  degree: number[];
  ears: { tri: number; tip: number }[];
};
type Core = {
  MIN_N: number;
  MAX_N: number;
  START_N: number;
  WIDTH: number;
  HEIGHT: number;
  makeDots(n: number, rng: () => number): Pt[];
  segmentsCross(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt | null;
  diagonalIsInside(s: State, a: number, b: number): boolean;
  isNext(s: State, a: number, b: number): boolean;
  fullTest(s: State): Test;
  finished(s: State): boolean;
  addDiagonal(s: State, a: number, b: number): { state: State | null; message: string | null; alarm: Pt | null };
  triangulate(s: State): Tri | null;
};

const core = (): Core =>
  (cores as unknown as Record<string, { TriangulationDualCore: Core }>)["triangulation-dual"]
    .TriangulationDualCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;

const MARGIN = 10;

function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function nValue(C: Core, v: unknown, label: string): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < C.MIN_N || v > C.MAX_N) {
    throw new Error(`${label} must be an integer in ${C.MIN_N}..${C.MAX_N}`);
  }
  return v;
}

function pointValue(C: Core, v: unknown, label: string): Pt {
  if (!isPlain(v)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(v, ["x", "y"], label);
  const { x, y } = v;
  if (typeof x !== "number" || !Number.isInteger(x) || x < MARGIN || x > C.WIDTH - MARGIN) {
    throw new Error(`${label}.x must be an integer in ${MARGIN}..${C.WIDTH - MARGIN}`);
  }
  if (typeof y !== "number" || !Number.isInteger(y) || y < MARGIN || y > C.HEIGHT - MARGIN) {
    throw new Error(`${label}.y must be an integer in ${MARGIN}..${C.HEIGHT - MARGIN}`);
  }
  return { x, y };
}

function ptsValue(C: Core, v: unknown, n: number, label: string): Pt[] {
  if (!Array.isArray(v) || v.length !== n) throw new Error(`${label} must be an array of ${n} corners`);
  return v.map((p, i) => pointValue(C, p, `${label}[${i}]`));
}

/** Structure of a diagonal list only: integers, a < b, not neighbours, no repeats, at most n - 3. */
function drawnValue(C: Core, v: unknown, n: number, label: string): number[][] {
  if (!Array.isArray(v) || v.length > n - 3) throw new Error(`${label} must be an array of at most ${n - 3} diagonals`);
  const probe: State = { n, pts: [], drawn: [] };
  const seen = new Set<string>();
  return v.map((d, i) => {
    if (!Array.isArray(d) || d.length !== 2) throw new Error(`${label}[${i}] must be a pair [a, b]`);
    const [a, b] = d;
    for (const e of [a, b]) {
      if (typeof e !== "number" || !Number.isInteger(e) || e < 0 || e >= n) {
        throw new Error(`${label}[${i}] must hold corner numbers in 0..${n - 1}`);
      }
    }
    if (a >= b) throw new Error(`${label}[${i}] must have a < b`);
    if (C.isNext(probe, a, b)) throw new Error(`${label}[${i}] joins neighbouring corners, so it is a side`);
    const key = `${a},${b}`;
    if (seen.has(key)) throw new Error(`${label}[${i}] repeats a diagonal`);
    seen.add(key);
    return [a, b];
  });
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["n", "pts", "drawn"], label);
  const n = nValue(C, source.n, `${label} n`);
  return {
    n,
    pts: ptsValue(C, source.pts, n, `${label} pts`),
    drawn: drawnValue(C, source.drawn, n, `${label} drawn`),
  };
}

/** Argument state: n (default 5), optional pts, optional drawn (each replayed through the core's rules). */
function stateFromArgs(C: Core, args: Json, extraAllowed: readonly string[] = []): State {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  const allowed = ["n", "pts", "drawn", ...extraAllowed];
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
  const hasPts = "pts" in args;
  let n: number;
  if ("n" in args) n = nValue(C, args.n, 'argument "n"');
  else if (hasPts && Array.isArray(args.pts)) n = nValue(C, args.pts.length, 'argument "pts" length');
  else n = C.START_N;
  // rng () => 0.5 means no shift: the corners of a regular polygon.
  const pts = hasPts ? ptsValue(C, args.pts, n, 'argument "pts"') : C.makeDots(n, () => 0.5);
  let s: State = { n, pts, drawn: [] };
  if ("drawn" in args) {
    for (const [a, b] of drawnValue(C, args.drawn, n, 'argument "drawn"')) {
      const r = C.addDiagonal(s, a, b);
      if (!r.state) throw new Error(`diagonal ${a}-${b} is refused: ${r.message}`);
      s = r.state;
    }
  }
  return s;
}

/** Every diagonal from corner 0, as the core accepts them. */
function fan(C: Core, s: State): State {
  let t: State = { n: s.n, pts: s.pts, drawn: [] };
  for (let k = 2; k <= s.n - 2; k++) {
    const r = C.addDiagonal(t, 0, k);
    if (!r.state) throw new Error(`the fan diagonal 0-${k} is refused: ${r.message}`);
    t = r.state;
  }
  return t;
}

/** Is corner v an ear, straight from the definition: chord v-1..v+1 inside and crossing no side. */
function isEar(C: Core, s: State, v: number): boolean {
  const n = s.n;
  const a = (v + n - 1) % n;
  const b = (v + 1) % n;
  if (!C.diagonalIsInside(s, a, b)) return false;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (i === a || i === b || j === a || j === b) continue;
    if (C.segmentsCross(s.pts[a], s.pts[b], s.pts[i], s.pts[j])) return false;
  }
  return true;
}

function dualFacts(T: Tri) {
  const nodes = T.triangles.length;
  const parent = T.triangles.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const [i, j] of T.dual) parent[find(i)] = find(j);
  const connected = new Set(T.triangles.map((_, i) => find(i))).size === 1;
  return {
    nodes,
    edges: T.dual.length,
    connected,
    isTree: connected && T.dual.length === nodes - 1,
    maxDegree: Math.max(...T.degree),
    leaves: T.degree.map((d, i) => (d <= 1 ? i : -1)).filter((i) => i >= 0),
  };
}

function triangulationReport(C: Core, s: State) {
  const T = C.triangulate(s);
  if (!T) return { complete: false, reason: "the triangulation is not complete (or not valid) yet" };
  const f = dualFacts(T);
  const earCorners = Array.from({ length: s.n }, (_, v) => v).filter((v) => isEar(C, s, v));
  const tips = T.ears.map((e) => e.tip);
  return {
    complete: true,
    triangleCount: T.triangles.length,
    diagonalCount: s.drawn.length,
    triangles: T.triangles,
    corner3Colouring: T.colors,
    dualEdges: T.dual,
    dualDegrees: T.degree,
    dual: f,
    leafTriangles: T.ears.map((e) => ({ triangle: e.tri, cornerAtTheTip: e.tip })),
    earCornersFromDefinition: earCorners,
    everyLeafTipIsAnEar: tips.every((t) => t >= 0 && earCorners.includes(t)),
  };
}

function picture(C: Core, s: State) {
  const t = C.fullTest(s);
  return {
    n: s.n,
    corners: s.pts,
    drawn: s.drawn,
    diagonalsDrawn: s.drawn.length,
    diagonalsNeeded: s.n - 3,
    diagonalsLeft: Math.max(0, s.n - 3 - s.drawn.length),
    finished: C.finished(s),
    valid: t.ok,
    problem: t.message,
    crossingPoint: t.alarm ? { x: r6(t.alarm.x), y: r6(t.alarm.y) } : null,
    badDiagonalIndex: t.bad,
    triangulation: triangulationReport(C, s),
  };
}

/** Exhaustive over a convex n-gon: every triangulation, through the core's own drawing rules. */
function countAll(C: Core, n: number) {
  const base: State = { n, pts: C.makeDots(n, () => 0.5), drawn: [] };
  const diags: number[][] = [];
  for (let a = 0; a < n; a++) for (let b = a + 2; b < n; b++) if (!(a === 0 && b === n - 1)) diags.push([a, b]);
  let count = 0;
  let treesOk = 0;
  let maxDeg = 0;
  let minEars = Infinity;
  let earsAreLeaves = 0;
  const walk = (s: State, from: number): void => {
    if (C.finished(s)) {
      const T = C.triangulate(s);
      if (!T) return;
      count++;
      const f = dualFacts(T);
      if (f.isTree && T.triangles.length === n - 2) treesOk++;
      maxDeg = Math.max(maxDeg, f.maxDegree);
      minEars = Math.min(minEars, T.ears.length);
      const tips = T.ears.map((e) => e.tip);
      const defs = Array.from({ length: n }, (_, v) => v).filter((v) => isEar(C, s, v));
      if (tips.every((t) => defs.includes(t))) earsAreLeaves++;
      return;
    }
    for (let k = from; k < diags.length; k++) {
      const r = C.addDiagonal(s, diags[k][0], diags[k][1]);
      if (r.state) walk(r.state, k + 1);
    }
  };
  walk(base, 0);
  return { n, triangulations: count, treesWithNMinus2Nodes: treesOk, maxDualDegree: maxDeg, fewestLeaves: count ? minEars : null, triangulationsWhereEveryLeafIsAnEar: earsAreLeaves };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Rebuild a board with the real core: corners, diagonals, whether the picture is valid, how many diagonals are left, and the triangulation with its dual once n - 3 diagonals are drawn. Accepts n (4..40, default 5), pts (n integer corners { x, y } in 10..450 by 10..330), and drawn (diagonals [a, b] replayed through the drawing rules). Omitted pts are a regular polygon.",
      args: '{ "n": 6, "drawn": [[0, 2], [0, 3], [0, 4]] }',
      run: (args) => {
        const C = core();
        return picture(C, stateFromArgs(C, args));
      },
    },
    try_diagonal: {
      describe:
        "Ask the drawing rules whether the diagonal a-b may be added to the board, and why not if it may not (zero length, crossing, a side, outside the polygon, repeated, or the triangulation already complete). Accepts a, b (corners 0..n-1) and the board arguments n, pts, drawn.",
      args: '{ "n": 6, "drawn": [[0, 2]], "a": 1, "b": 4 }',
      run: (args) => {
        const C = core();
        const s = stateFromArgs(C, args, ["a", "b"]);
        const corner = (k: string): number => {
          const v = args[k];
          if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= s.n) {
            throw new Error(`argument "${k}" must be an integer corner in 0..${s.n - 1}`);
          }
          return v;
        };
        const a = corner("a");
        const b = corner("b");
        const r = C.addDiagonal(s, a, b);
        return {
          a,
          b,
          allowed: r.state !== null,
          message: r.message,
          crossingPoint: r.alarm ? { x: r6(r.alarm.x), y: r6(r.alarm.y) } : null,
          drawnAfter: r.state ? r.state.drawn : s.drawn,
          diagonalsLeft: r.state ? Math.max(0, s.n - 3 - r.state.drawn.length) : Math.max(0, s.n - 3 - s.drawn.length),
        };
      },
    },
    count_and_dual: {
      describe:
        "Triangulate a polygon (the diagonals you give, or the fan from corner 0 when drawn is omitted) and report the counts and the dual: triangles versus corners, diagonals versus corners, dual edges, whether the dual is connected with no cycle, its largest degree. Accepts n, pts, drawn.",
      args: '{ "n": 8 }',
      run: (args) => {
        const C = core();
        const given = stateFromArgs(C, args);
        const s = "drawn" in args ? given : fan(C, given);
        const T = C.triangulate(s);
        if (!T) throw new Error(`the diagonals drawn (${s.drawn.length} of ${s.n - 3}) do not make a complete triangulation`);
        const f = dualFacts(T);
        return {
          n: s.n,
          drawn: s.drawn,
          triangles: T.triangles,
          triangleCount: T.triangles.length,
          diagonalCount: s.drawn.length,
          dualEdges: T.dual,
          dualDegrees: T.degree,
          dual: f,
          trianglesEqualNMinus2: T.triangles.length === s.n - 2,
          diagonalsEqualNMinus3: s.drawn.length === s.n - 3,
          dualEdgesEqualNMinus3: T.dual.length === s.n - 3,
          maxDegreeAtMostThree: f.maxDegree <= 3,
          corner3Colouring: T.colors,
        };
      },
    },
    ears: {
      describe:
        "Find the leaves of the dual and the ears of the polygon (a corner whose chord to its two neighbours lies inside the polygon and crosses no side, tested from that definition), and compare them. Triangulates the given diagonals, or the fan from corner 0 when drawn is omitted. Accepts n, pts, drawn.",
      args: '{ "n": 7, "drawn": [[0, 2], [2, 4], [2, 6], [4, 6]] }',
      run: (args) => {
        const C = core();
        const given = stateFromArgs(C, args);
        const s = "drawn" in args ? given : fan(C, given);
        const T = C.triangulate(s);
        if (!T) throw new Error(`the diagonals drawn (${s.drawn.length} of ${s.n - 3}) do not make a complete triangulation`);
        const f = dualFacts(T);
        const defs = Array.from({ length: s.n }, (_, v) => v).filter((v) => isEar(C, s, v));
        const tips = T.ears.map((e) => e.tip);
        return {
          n: s.n,
          drawn: s.drawn,
          leaves: T.ears.map((e) => ({ triangle: e.tri, corners: T.triangles[e.tri], cornerAtTheTip: e.tip })),
          leafCount: T.ears.length,
          atLeastTwoLeaves: T.ears.length >= 2,
          earCornersFromDefinition: defs,
          everyLeafTipIsAnEar: tips.every((t) => t >= 0 && defs.includes(t)),
          dual: f,
        };
      },
    },
    count_all: {
      describe:
        "Exhaustively list every triangulation of a convex n-gon (n from 4 to 8) through the core's drawing rules and check each: how many there are, that every dual is a tree on n - 2 nodes with degree at most 3, the fewest leaves seen, and that every leaf tip is an ear.",
      args: '{ "n": 6 }',
      run: (args) => {
        const C = core();
        if (!isPlain(args)) throw new Error("arguments must be an object");
        for (const k of Object.keys(args)) if (k !== "n") throw new Error(`unknown argument "${k}"`);
        const n = "n" in args ? args.n : 6;
        if (typeof n !== "number" || !Number.isInteger(n) || n < C.MIN_N || n > 8) {
          throw new Error(`argument "n" must be an integer in ${C.MIN_N}..8`);
        }
        return countAll(C, n);
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and describe it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Triangulation Dual state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Triangulation Dual position");
  const p = picture(C, s);
  const words: string[] = [
    `A ${s.n}-sided polygon with ${s.drawn.length} of the ${s.n - 3} non-crossing diagonals drawn.`,
  ];
  if (!p.valid) words.push(`The picture is not valid: ${p.problem}`);
  else if (p.finished) words.push("The polygon is cut into triangles and the dual is shown.");
  else words.push(`${p.diagonalsLeft} more diagonal(s) are needed before the polygon is cut into triangles.`);
  return {
    stateVersion,
    kind: "demo",
    ...p,
    inWords: words.join(" "),
    note:
      "An interactive demo with no win or loss. The corners and diagonals are rebuilt with the same core the page draws with. For a Socratic tutor: ask what the learner notices about the triangles and the dual graph before naming any property.",
  };
}
