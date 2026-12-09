/*
 * run_game_logic actions and saved-position reader for Translation.
 *
 * The real core is translation/translation-core.js (global TranslationCore),
 * copied into src/generated/cores/ at build time. Every picture and number
 * reported here comes from it: shapes are moved with translateShape, whole
 * chains with levels, and sums with totalVector. Nothing here reimplements the
 * maths; the checks only compare one core result with another. See _shared.ts
 * for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Vec = { p: Pt; q: Pt };
type Shape = { pts: Pt[]; hue: number };
type State = {
  w: number;
  h: number;
  n: number;
  vectors: Vec[];
  shapes: Shape[];
  kind: number;
  showDrags: boolean;
};
type Core = {
  W: number;
  H: number;
  MIN_VECTORS: number;
  MAX_VECTORS: number;
  MIN_SIDES: number;
  MAX_SIDES: number;
  KINDS: string[];
  start(rand?: () => number): State;
  addNGon(state: State, n: number, rand?: () => number): State;
  removeLast(state: State): State | null;
  moveVertex(state: State, s: number, v: number, pt: Pt): State;
  vectorOf(v: Vec): Pt;
  translateShape(vec: Vec, shape: Shape): Shape;
  levels(state: State): Shape[][];
  totalVector(state: State, k?: number): Pt;
};

const MAX_SHAPES = 100;
const MAX_COMPONENT = 1000;
const MAX_ORDER_VECTORS = 6;
const TOL = 1e-9;

const core = (): Core =>
  (cores as unknown as Record<string, { TranslationCore: Core }>)["translation"].TranslationCore;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6;
const pt = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const dist = (a: Pt, b: Pt): number => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a: Pt, b: Pt): boolean => Math.abs(a.x - b.x) < TOL && Math.abs(a.y - b.y) < TOL;

/** Saved positions have exactly the fields the page records; nothing silent is ignored. */
function exactFields(o: Json, allowed: readonly string[], label: string): void {
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new Error(`${label} has an unknown field "${k}"`);
  for (const k of allowed) if (!(k in o)) throw new Error(`${label} is missing "${k}"`);
}

function pointValue(C: Core, value: unknown, label: string): Pt {
  if (!isPlain(value)) throw new Error(`${label} must be an object { x, y }`);
  exactFields(value, ["x", "y"], label);
  const { x, y } = value;
  if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > C.W) {
    throw new Error(`${label}.x must be a finite number in 0..${C.W}`);
  }
  if (typeof y !== "number" || !Number.isFinite(y) || y < 0 || y > C.H) {
    throw new Error(`${label}.y must be a finite number in 0..${C.H}`);
  }
  return { x, y };
}

function readState(C: Core, source: Json, label: string): State {
  if (!isPlain(source)) throw new Error(`${label} must be an object`);
  exactFields(source, ["w", "h", "n", "vectors", "shapes", "kind", "showDrags"], label);
  if (source.w !== C.W || source.h !== C.H) throw new Error(`${label} must be on the ${C.W} by ${C.H} canvas`);
  const n = source.n;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.MIN_VECTORS || n > C.MAX_VECTORS) {
    throw new Error(`${label} n must be an integer in ${C.MIN_VECTORS}..${C.MAX_VECTORS}`);
  }
  if (!Array.isArray(source.vectors) || source.vectors.length !== n) {
    throw new Error(`${label} vectors must be an array of ${n} vectors`);
  }
  const vectors: Vec[] = source.vectors.map((v, i) => {
    if (!isPlain(v)) throw new Error(`${label} vectors[${i}] must be an object { p, q }`);
    exactFields(v, ["p", "q"], `${label} vectors[${i}]`);
    return {
      p: pointValue(C, v.p, `${label} vectors[${i}].p`),
      q: pointValue(C, v.q, `${label} vectors[${i}].q`),
    };
  });
  if (!Array.isArray(source.shapes) || source.shapes.length > MAX_SHAPES) {
    throw new Error(`${label} shapes must be an array of at most ${MAX_SHAPES} shapes`);
  }
  const shapes: Shape[] = source.shapes.map((s, i) => {
    if (!isPlain(s)) throw new Error(`${label} shapes[${i}] must be an object { pts, hue }`);
    exactFields(s, ["pts", "hue"], `${label} shapes[${i}]`);
    if (!Array.isArray(s.pts) || s.pts.length < C.MIN_SIDES || s.pts.length > C.MAX_SIDES) {
      throw new Error(`${label} shapes[${i}].pts must be an array of ${C.MIN_SIDES}..${C.MAX_SIDES} points`);
    }
    const hue = s.hue;
    if (typeof hue !== "number" || !Number.isInteger(hue) || hue < 0 || hue > 359) {
      throw new Error(`${label} shapes[${i}].hue must be an integer in 0..359`);
    }
    return { pts: s.pts.map((p, j) => pointValue(C, p, `${label} shapes[${i}].pts[${j}]`)), hue };
  });
  const kind = source.kind;
  if (typeof kind !== "number" || !Number.isInteger(kind) || kind < 0 || kind >= C.KINDS.length) {
    throw new Error(`${label} kind must be an integer in 0..${C.KINDS.length - 1}`);
  }
  if (typeof source.showDrags !== "boolean") throw new Error(`${label} showDrags must be true or false`);
  return { w: C.W, h: C.H, n, vectors, shapes, kind, showDrags: source.showDrags };
}

/* ---------- argument helpers for the actions ---------- */

function checkArgs(args: Json, allowed: readonly string[]): void {
  if (!isPlain(args)) throw new Error("arguments must be an object");
  for (const k of Object.keys(args)) if (!allowed.includes(k)) throw new Error(`unknown argument "${k}"`);
}

function pairValue(v: unknown, label: string): [number, number] {
  if (!Array.isArray(v) || v.length !== 2) throw new Error(`${label} must be a pair [dx, dy]`);
  const [a, b] = v;
  for (const c of [a, b]) {
    if (typeof c !== "number" || !Number.isFinite(c) || Math.abs(c) > MAX_COMPONENT) {
      throw new Error(`${label} must hold finite numbers with absolute value at most ${MAX_COMPONENT}`);
    }
  }
  return [a as number, b as number];
}

/** Displacements [dx, dy]; a vector only matters through head minus tail, so each is drawn from the origin. */
function displacements(C: Core, args: Json, min: number, max: number, fallback: [number, number][]): Vec[] {
  let list: [number, number][];
  if (args.vectors === undefined) list = fallback;
  else {
    if (!Array.isArray(args.vectors) || args.vectors.length < min || args.vectors.length > max) {
      throw new Error(`argument "vectors" must be an array of ${min}..${max} pairs [dx, dy]`);
    }
    list = args.vectors.map((v, i) => pairValue(v, `vectors[${i}]`));
  }
  void C;
  return list.map(([dx, dy]) => ({ p: { x: 0, y: 0 }, q: { x: dx, y: dy } }));
}

/** One shape: a regular n-gon from the core, or the given corners (their count is the number of sides). */
function shapeFromArgs(C: Core, args: Json): Shape {
  let sides = 5;
  if (args.sides !== undefined) {
    const s = args.sides;
    if (typeof s !== "number" || !Number.isInteger(s) || s < C.MIN_SIDES || s > C.MAX_SIDES) {
      throw new Error(`argument "sides" must be an integer in ${C.MIN_SIDES}..${C.MAX_SIDES}`);
    }
    sides = s;
  }
  let pts: Pt[] | null = null;
  if (args.points !== undefined) {
    if (!Array.isArray(args.points) || args.points.length < C.MIN_SIDES || args.points.length > C.MAX_SIDES) {
      throw new Error(`argument "points" must be an array of ${C.MIN_SIDES}..${C.MAX_SIDES} pairs [x, y]`);
    }
    if (args.sides !== undefined && args.points.length !== sides) {
      throw new Error(`argument "points" has ${args.points.length} corners but "sides" is ${sides}`);
    }
    sides = args.points.length;
    pts = args.points.map((p, i) => {
      if (!Array.isArray(p) || p.length !== 2) throw new Error(`points[${i}] must be a pair [x, y]`);
      const [x, y] = p;
      if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y) ||
          x < 0 || x > C.W || y < 0 || y > C.H) {
        throw new Error(`points[${i}] must be finite and inside 0..${C.W} by 0..${C.H}`);
      }
      return { x, y };
    });
  }
  let s = C.removeLast(C.start(() => 0)) as State;
  s = C.addNGon(s, sides, () => 0);
  if (pts) pts.forEach((p, v) => { s = C.moveVertex(s, 0, v, p); });
  return s.shapes[0];
}

function stateOf(C: Core, vectors: Vec[], shape: Shape): State {
  const base = C.removeLast(C.start(() => 0)) as State;
  return { ...base, n: vectors.length, vectors, shapes: [shape] };
}

const signedArea = (pts: Pt[]): number => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const j = (i + 1) % pts.length;
    a += pts[i].x * pts[j].y - pts[j].x * pts[i].y;
  }
  return a / 2;
};

const permutations = <T>(xs: T[]): T[][] =>
  xs.length <= 1
    ? [xs.slice()]
    : xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((rest) => [x, ...rest]));

const sameShape = (a: Shape, b: Shape): boolean =>
  a.pts.length === b.pts.length && a.pts.every((p, i) => near(p, b.pts[i]));

/* ---------- actions ---------- */

/** Level by level: where one corner goes, and whether that equals corner + the sum so far. */
function chain(C: Core, vectors: Vec[], shape: Shape) {
  const s = stateOf(C, vectors, shape);
  const lv = C.levels(s);
  const rows = lv.map((level, k) => {
    const total = C.totalVector(s, k);
    const moved = { x: level[0].pts[0].x - shape.pts[0].x, y: level[0].pts[0].y - shape.pts[0].y };
    return {
      copy: k,
      vectorApplied: k === 0 ? null : pt(C.vectorOf(vectors[k - 1])),
      cornerOneAt: pt(level[0].pts[0]),
      movedFromOriginal: pt(moved),
      sumOfFirstKVectors: pt(total),
      cornerMoveEqualsSum: Math.abs(moved.x - total.x) < 1e-6 && Math.abs(moved.y - total.y) < 1e-6,
      everyCornerMovesTheSame: level[0].pts.every((p, i) =>
        Math.abs(p.x - shape.pts[i].x - total.x) < 1e-6 && Math.abs(p.y - shape.pts[i].y - total.y) < 1e-6),
    };
  });
  const total = C.totalVector(s);
  return {
    vectorCount: vectors.length,
    sides: shape.pts.length,
    rows,
    totalVector: pt(total),
    chainIsOneTranslationBySum: rows.every((r) => r.everyCornerMovesTheSame),
    returnsToStart: Math.abs(total.x) < 1e-9 && Math.abs(total.y) < 1e-9,
  };
}

/** Try every order of the vectors: the last copy is the same, the copies in between are not. */
function orderCheck(C: Core, vectors: Vec[], shape: Shape) {
  const idx = vectors.map((_, i) => i);
  const base = C.levels(stateOf(C, vectors, shape));
  const baseLast = base[base.length - 1][0];
  const orders = permutations(idx);
  let sameLast = 0;
  const middles = new Set<string>();
  for (const order of orders) {
    const lv = C.levels(stateOf(C, order.map((i) => vectors[i]), shape));
    if (sameShape(lv[lv.length - 1][0], baseLast)) sameLast++;
    for (let k = 1; k < lv.length - 1; k++) {
      middles.add(`${k}:${lv[k][0].pts[0].x.toFixed(6)},${lv[k][0].pts[0].y.toFixed(6)}`);
    }
  }
  return {
    vectorCount: vectors.length,
    ordersTried: orders.length,
    ordersWithSameLastCopy: sameLast,
    lastCopyIndependentOfOrder: sameLast === orders.length,
    lastCornerOneAt: pt(baseLast.pts[0]),
    distinctInBetweenPositionsOfCornerOne: middles.size,
    totalVector: pt(C.totalVector(stateOf(C, vectors, shape))),
  };
}

/** T_V then T_-V, and fixed points: the zero vector fixes every corner, any other fixes none. */
function inverseCheck(C: Core, v: Vec, shape: Shape) {
  const minus: Vec = { p: v.q, q: v.p };
  const there = C.translateShape(v, shape);
  const back = C.translateShape(minus, there);
  const d = C.vectorOf(v);
  const zero = Math.abs(d.x) < 1e-12 && Math.abs(d.y) < 1e-12;
  const fixedCorners = shape.pts.filter((p, i) => near(p, there.pts[i])).length;
  return {
    vector: pt(d),
    length: r6(Math.hypot(d.x, d.y)),
    isZeroVector: zero,
    afterTv: there.pts.map(pt),
    afterTvThenMinusV: back.pts.map(pt),
    backToStart: sameShape(back, shape),
    cornersLeftInPlace: fixedCorners,
    anyFixedPoint: fixedCorners > 0,
    fixesEverything: fixedCorners === shape.pts.length,
  };
}

/** What a translation keeps: distances, angles (via parallel edges), orientation, and PP' = QQ'. */
function preservationCheck(C: Core, v: Vec, shape: Shape) {
  const image = C.translateShape(v, shape);
  const n = shape.pts.length;
  let maxDistanceChange = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      maxDistanceChange = Math.max(maxDistanceChange, Math.abs(dist(shape.pts[i], shape.pts[j]) - dist(image.pts[i], image.pts[j])));
    }
  }
  let maxCrossOfEdges = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const e = { x: shape.pts[j].x - shape.pts[i].x, y: shape.pts[j].y - shape.pts[i].y };
    const f = { x: image.pts[j].x - image.pts[i].x, y: image.pts[j].y - image.pts[i].y };
    maxCrossOfEdges = Math.max(maxCrossOfEdges, Math.abs(e.x * f.y - e.y * f.x));
  }
  const steps = shape.pts.map((p, i) => ({ x: image.pts[i].x - p.x, y: image.pts[i].y - p.y }));
  const equalSteps = steps.every((s) => near(s, steps[0]));
  const a0 = signedArea(shape.pts);
  const a1 = signedArea(image.pts);
  return {
    vector: pt(C.vectorOf(v)),
    sides: n,
    isometry: maxDistanceChange < 1e-6,
    maxDistanceChange: r6(maxDistanceChange),
    imageEdgesParallelToOriginals: maxCrossOfEdges < 1e-6,
    allPPprimeEqual: equalSteps,
    signedAreaBefore: r6(a0),
    signedAreaAfter: r6(a1),
    orientationKept: Math.abs(a0 - a1) < 1e-6,
    allHold: maxDistanceChange < 1e-6 && maxCrossOfEdges < 1e-6 && equalSteps && Math.abs(a0 - a1) < 1e-6,
  };
}

const SHAPE_KEYS = ["sides", "points"] as const;

export function actions(): GameActions {
  return {
    chain: {
      describe:
        "Move one shape along a chain of vectors the way the page does (each copy is the previous copy moved by the next vector). Reports, copy by copy, where corner 1 sits, the sum of the first k vectors, and whether every corner of copy k moved by exactly that sum. Arguments: vectors (1..20 pairs [dx, dy], each at most 1000 in size), sides (3..20, default 5) or points (corner pairs [x, y] inside 0..400 by 0..300).",
      args: '{ "vectors": [[30, 50], [-10, 20], [15, -40]], "sides": 5 }',
      run: (args) => {
        const C = core();
        checkArgs(args, ["vectors", ...SHAPE_KEYS]);
        return chain(C, displacements(C, args, C.MIN_VECTORS, C.MAX_VECTORS, [[30, 50], [-10, 20], [15, -40]]), shapeFromArgs(C, args));
      },
    },
    order_check: {
      describe:
        "Try every order of 2..6 vectors on one shape and compare the last copy each time, counting how many different in-between positions the first corner visits. Arguments: vectors (2..6 pairs [dx, dy]), sides or points as in chain.",
      args: '{ "vectors": [[30, 50], [-10, 20], [15, -40]], "sides": 4 }',
      run: (args) => {
        const C = core();
        checkArgs(args, ["vectors", ...SHAPE_KEYS]);
        return orderCheck(C, displacements(C, args, 2, MAX_ORDER_VECTORS, [[30, 50], [-10, 20], [15, -40]]), shapeFromArgs(C, args));
      },
    },
    inverse_check: {
      describe:
        "Translate a shape by V and then by the reversed vector, and count corners left in place, so you can see when a translation fixes a point. Arguments: vector (one pair [dx, dy], default [30, 50], zero allowed), sides or points as in chain.",
      args: '{ "vector": [30, 50], "sides": 5 }',
      run: (args) => {
        const C = core();
        checkArgs(args, ["vector", ...SHAPE_KEYS]);
        const [dx, dy] = args.vector === undefined ? [30, 50] : pairValue(args.vector, "vector");
        return inverseCheck(C, { p: { x: 0, y: 0 }, q: { x: dx, y: dy } }, shapeFromArgs(C, args));
      },
    },
    preservation_check: {
      describe:
        "Translate a shape by V and measure what changed and what did not: every pairwise corner distance, whether image edges stay parallel to the originals, whether every corner moved by the same step, and the signed area (orientation). Arguments: vector (one pair [dx, dy], default [30, 50]), sides or points as in chain.",
      args: '{ "vector": [-25, 40], "points": [[100, 80], [180, 90], [150, 150]] }',
      run: (args) => {
        const C = core();
        checkArgs(args, ["vector", ...SHAPE_KEYS]);
        const [dx, dy] = args.vector === undefined ? [30, 50] : pairValue(args.vector, "vector");
        return preservationCheck(C, { p: { x: 0, y: 0 }, q: { x: dx, y: dy } }, shapeFromArgs(C, args));
      },
    },
  };
}

/** Strictly validate the page's saved position, then rebuild and measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Translation state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state, "saved Translation position");
  const lv = C.levels(s);
  const total = C.totalVector(s);
  const outside = (sh: Shape): boolean => sh.pts.some((p) => p.x < 0 || p.x > C.W || p.y < 0 || p.y > C.H);
  const copies = lv.slice(1).flat();
  const vectors = s.vectors.map((v, i) => {
    const d = C.vectorOf(v);
    return { index: i + 1, displacement: pt(d), length: r6(Math.hypot(d.x, d.y)) };
  });
  const shapesReport = s.shapes.map((sh, i) => ({
    index: i + 1,
    corners: sh.pts.length,
    signedArea: r6(signedArea(sh.pts)),
    copiesOffCanvas: lv.slice(1).filter((level) => outside(level[i])).length,
    cornerOnePath: lv.map((level) => pt(level[i].pts[0])),
  }));
  const lastMatchesSum = s.shapes.every((sh, i) =>
    sh.pts.every((p, j) => {
      const last = lv[lv.length - 1][i].pts[j];
      return Math.abs(last.x - p.x - total.x) < 1e-6 && Math.abs(last.y - p.y - total.y) < 1e-6;
    }));
  const zeroTotal = Math.abs(total.x) < 1e-9 && Math.abs(total.y) < 1e-9;
  const description =
    `${s.shapes.length} shape${s.shapes.length === 1 ? "" : "s"} and ${s.n} vector${s.n === 1 ? "" : "s"} on the ${C.W} by ${C.H} canvas, drawn as "${C.KINDS[s.kind]}"` +
    `${s.showDrags ? "" : " with the arrow handles hidden"}. ` +
    (s.shapes.length === 0
      ? "There is no shape to move, so the arrows act on nothing yet. "
      : `Vector 1 moves every corner by (${r6(vectors[0].displacement.x)}, ${r6(vectors[0].displacement.y)}); ${(s.n) * s.shapes.length} copies are drawn. `) +
    (s.n >= 2 ? `The arrows add up to (${r6(total.x)}, ${r6(total.y)}). ` : "") +
    (zeroTotal && s.n >= 2 ? "The last copy lands exactly on the original. " : "") +
    (copies.some(outside) ? "Some copies run off the canvas." : "Every copy is on the canvas.");
  return {
    stateVersion,
    kind: "demo",
    description,
    canvas: { w: C.W, h: C.H },
    drawingStyle: C.KINDS[s.kind],
    handlesShown: s.showDrags,
    vectorCount: s.n,
    shapeCount: s.shapes.length,
    vectors,
    totalVector: pt(total),
    chainReturnsToStart: zeroTotal,
    shapes: shapesReport,
    copiesDrawn: copies.length,
    lastCopyEqualsShapePlusTotal: lastMatchesSum,
    tutorQuestions: [
      "Where would corner 1 of the last copy be if you could draw only one arrow from the original?",
      "If you drag arrow 1 by its middle, which copies move, and which stay put?",
      "What would change if the arrows were applied in a different order?",
    ],
    note:
      "An interactive geometry demo with no win or loss. The saved vectors and shapes are rebuilt with the same core the page draws with. Ask the learner to predict the last copy before revealing the sum.",
  };
}
