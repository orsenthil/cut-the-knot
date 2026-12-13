/*
 * run_game_logic actions and saved-position reader for Two Triangles.
 *
 * Everything is computed with the game's real core
 * (two-triangles/two-triangles-core.js, copied into src/generated/cores/ at
 * build time as cores["two-triangles"]).
 *
 * A triangle ABC and a point X. Two dots sit on the side AB. From a dot the
 * walk goes round the triangle: through the dot draw a line parallel to one
 * cevian (a line from a vertex to X) until it meets the next side, then
 * parallel to the next cevian, then the third. After three steps it is back on
 * AB, at an affine map of the starting fraction s. Where the map fixes s the
 * walk closes into a triangle: for X at the centroid that is s = 2/3 in the red
 * order (A, B, C) and s = 1/3 in the blue order (B, A, C). The two closed
 * triangles are congruent, and a half turn about the centre computed from X
 * swaps them - the Star of David when X is the centroid.
 *
 * The centre is the complement of the isotomic conjugate of X: invert X's
 * barycentric coordinates and add them in pairs, which is the isotomic
 * conjugate followed by the half-size turn about the centroid. For X at the
 * centroid it is the centroid again; for X at the orthocenter it is the
 * Lemoine point.
 *
 * Coordinates are the page's board units: x to the right, y downwards, on a
 * 360 x 270 board (the applet laid the triangle out in 360 x 250 and the board
 * adds room below). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface Show {
  red: boolean;
  blue: boolean;
  cevians: boolean;
  connections: boolean;
  center: boolean;
  reflection: boolean;
}

interface TwoState { A: Pt; B: Pt; C: Pt; X: Pt; red: number; blue: number; show: Show; }

interface PathInfo { start: Pt; path: (Pt | null)[]; gap: number | null; closed: boolean; }

interface Computed {
  A: Pt; B: Pt; C: Pt; X: Pt; tri: Pt[];
  centroid: Pt;
  feet: { a: Pt | null; b: Pt | null; c: Pt | null };
  red: PathInfo;
  blue: PathInfo;
  center: Pt | null;
  reflection: Pt[];
  connections: [Pt, Pt][] | null;
  show: Show;
}

interface TwoTrianglesCoreType {
  WIDTH: number;
  HEIGHT: number;
  VIEW_HEIGHT: number;
  CLOSE: number;
  RED_ORDER: number[];
  BLUE_ORDER: number[];
  start(): TwoState;
  compute(s: TwoState): Computed;
  move(s: TwoState, name: string, q: Pt): TwoState;
  describe(f: Computed): { text: string; kind: string | null };
  fixedPoint(tri: Pt[], X: Pt, order: number[]): number | null;
  returnFraction(s: number, tri: Pt[], X: Pt, order: number[]): number | null;
  computeCenter(P: Pt, tri: Pt[]): Pt | null;
  construct(P: Pt, tri: Pt[], X: Pt, order: number[]): (Pt | null)[];
  lerp(a: Pt, b: Pt, t: number): Pt;
  dist(a: Pt, b: Pt): number;
  centroid(A: Pt, B: Pt, C: Pt): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): TwoTrianglesCoreType => {
  const entry = (cores as unknown as Record<string, { TwoTrianglesCore: TwoTrianglesCoreType } | undefined>)["two-triangles"];
  if (!entry?.TwoTrianglesCore) {
    throw new Error(
      'the generated cores have no "two-triangles" entry yet: add ' +
      '"two-triangles/two-triangles-core.js": ["TwoTrianglesCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.TwoTrianglesCore;
};

const SHOW_KEYS: (keyof Show)[] = ["red", "blue", "cevians", "connections", "center", "reflection"];
const DRAG_NAMES = ["A", "B", "C", "X", "red", "blue"];

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const ptOut = (p: Pt, f: (v: number) => number = r3): Pt | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;
const frac = (v: number | null): number | null => (v === null || !Number.isFinite(v) ? null : r6(v));

const NOTE =
  "Board units: x to the right, y downwards, on a 360 x 270 board. A path counts as closed when it comes back within " +
  "2 board units of its start. The centre is the complement of the isotomic conjugate of X: invert X's barycentric " +
  "coordinates and add them in pairs, which is the isotomic conjugate followed by the half-size turn about the centroid.";

/** One [x, y] pair of finite numbers from the arguments. */
function pointArg(args: Json, key: string): Pt {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`argument "${key}" must be an [x, y] pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
}

/** The argument point, or the fallback when it is not given. */
function pointOr(args: Json, key: string, fallback: Pt): Pt {
  return args[key] === undefined || args[key] === null ? fallback : pointArg(args, key);
}

interface ClosedTriangle { vertices: [Pt, Pt, Pt]; sides: [number, number, number]; }

/** The triangle a walk closes into at a fixed point, with its side lengths sorted. */
function closedTriangle(
  C: TwoTrianglesCoreType,
  tri: Pt[],
  X: Pt,
  fixed: number | null,
  order: number[],
): ClosedTriangle | null {
  if (fixed === null) return null;
  const start = C.lerp(tri[0], tri[1], fixed);
  const path = C.construct(start, tri, X, order);
  const [p1, p2] = path;
  if (!p1 || !p2) return null;
  const vertices: [Pt, Pt, Pt] = [start, p1, p2];
  const sides = [
    C.dist(vertices[0], vertices[1]),
    C.dist(vertices[1], vertices[2]),
    C.dist(vertices[2], vertices[0]),
  ].sort((a, b) => a - b) as [number, number, number];
  return { vertices, sides };
}

/** Whether the two triangles have the same three side lengths, and by how much they miss. */
function compare(a: ClosedTriangle, b: ClosedTriangle): { congruent: boolean; maxSideDifference: number } {
  const maxSideDifference = Math.max(...a.sides.map((s, i) => Math.abs(s - b.sides[i])));
  return { congruent: maxSideDifference < 1e-6, maxSideDifference };
}

/** Whether the half turn about the centre carries every vertex of a onto one of b. */
function halfTurnSwaps(C: TwoTrianglesCoreType, a: ClosedTriangle, b: ClosedTriangle, centre: Pt): boolean {
  return a.vertices.every((p) =>
    b.vertices.some((q) => C.dist({ x: 2 * centre.x - p.x, y: 2 * centre.y - p.y }, q) < 1e-6),
  );
}

/** The picture the core computes from a position, rounded for reading. */
function figure(C: TwoTrianglesCoreType, s: TwoState): Json {
  const tri = [s.A, s.B, s.C];
  const f = C.compute(s);
  const centre = C.computeCenter(s.X, tri);
  const redFixed = C.fixedPoint(tri, s.X, C.RED_ORDER);
  const blueFixed = C.fixedPoint(tri, s.X, C.BLUE_ORDER);
  const red = closedTriangle(C, tri, s.X, redFixed, C.RED_ORDER);
  const blue = closedTriangle(C, tri, s.X, blueFixed, C.BLUE_ORDER);
  const compared = red && blue ? compare(red, blue) : null;
  const words = C.describe(f);
  return {
    board: { width: C.WIDTH, height: C.HEIGHT, viewHeight: C.VIEW_HEIGHT, closeDistance: C.CLOSE },
    points: { A: ptOut(s.A), B: ptOut(s.B), C: ptOut(s.C), X: ptOut(s.X), centroid: ptOut(f.centroid) },
    centre: centre ? ptOut(centre) : null,
    closing: { red: frac(redFixed), blue: frac(blueFixed) },
    redTriangle: red ? red.vertices.map((p) => ptOut(p)) : null,
    blueTriangle: blue ? blue.vertices.map((p) => ptOut(p)) : null,
    sideLengths: red && blue ? { red: red.sides.map(r3), blue: blue.sides.map(r3) } : null,
    congruent: compared ? compared.congruent : null,
    maxSideDifference: compared ? r6(compared.maxSideDifference) : null,
    halfTurnSwapsThem: centre && red && blue ? halfTurnSwaps(C, red, blue, centre) : null,
    dots: {
      red: {
        fraction: r6(s.red),
        returnsAt: frac(C.returnFraction(s.red, tri, s.X, C.RED_ORDER)),
        closed: f.red.closed,
        gap: f.red.gap === null ? null : r3(f.red.gap),
      },
      blue: {
        fraction: r6(s.blue),
        returnsAt: frac(C.returnFraction(s.blue, tri, s.X, C.BLUE_ORDER)),
        closed: f.blue.closed,
        gap: f.blue.gap === null ? null : r3(f.blue.gap),
      },
    },
    show: s.show,
    status: { text: words.text, kind: words.kind },
  };
}

/** The closing fractions, centre and dots, for a drag's before and after. */
function landmarks(C: TwoTrianglesCoreType, s: TwoState): Json {
  const tri = [s.A, s.B, s.C];
  const centre = C.computeCenter(s.X, tri);
  return {
    X: ptOut(s.X),
    centroid: ptOut(C.centroid(s.A, s.B, s.C)),
    centre: centre ? ptOut(centre) : null,
    closing: { red: frac(C.fixedPoint(tri, s.X, C.RED_ORDER)), blue: frac(C.fixedPoint(tri, s.X, C.BLUE_ORDER)) },
    dots: { red: r6(s.red), blue: r6(s.blue) },
  };
}

export function actions(): GameActions {
  return {
    two_triangles: {
      describe:
        "For a triangle ABC and a point X, find the two fractions of AB whose walks close into triangles, the two closed " +
        "triangles themselves, and the centre of the half turn that swaps them. Reports whether the two triangles are " +
        "congruent and whether the half turn about the centre carries one onto the other. For X at the centroid the " +
        "closing fractions are 2/3 and 1/3 and the centre is the centroid; for X at the orthocenter the centre is the " +
        "Lemoine point.",
      args: '{ "A": [254.169, 208.333], "B": [107.831, 208.333], "C": [180, 83.333], "X": [180, 166.667] }',
      run: (args) => {
        const C = core();
        const s: TwoState = {
          ...C.start(),
          A: pointArg(args, "A"),
          B: pointArg(args, "B"),
          C: pointArg(args, "C"),
          X: pointArg(args, "X"),
        };
        return { ...figure(C, s), note: NOTE };
      },
    },

    drag: {
      describe:
        "From the opening figure (X at the centroid), drag one of the corners A, B, C or the meeting point X to board " +
        "x, y, or slide the red or blue dot along side AB, as the page does. Returns the closing fractions, the centre " +
        "and the dots before and after. The two closed triangles stay congruent and a half turn about the centre still " +
        "swaps them.",
      args: '{ "point": "X", "x": 140, "y": 140 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "");
        if (!DRAG_NAMES.includes(name)) {
          throw new Error(`argument "point" must be one of ${DRAG_NAMES.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.move(before, name, { x, y });
        const isDot = name === "red" || name === "blue";
        return {
          dragged: name,
          to: isDot
            ? { fraction: r6(after[name as "red" | "blue"]) }
            : ptOut(after[name as "A" | "B" | "C" | "X"]),
          before: landmarks(C, before),
          after: landmarks(C, after),
          note: "Only a drag moves the figure; the closing fractions follow X. " + NOTE,
        };
      },
    },

    walk: {
      describe:
        "Send the dot at fraction `s` of side AB once round the triangle, each step parallel to a cevian from X, in the " +
        "red order (A, B, C) or the blue one (B, A, C). Returns the fraction of AB it comes back at, the path's three " +
        "landing points, and the closing fraction (the fixed point of that map); the walk closes into a triangle " +
        "exactly when it returns at s. With X at the centroid the closing fractions are 2/3 and 1/3. A, B, C and X " +
        "default to the opening figure.",
      args: '{ "s": 0.7, "order": "red" }',
      run: (args) => {
        const C = core();
        const open = C.start();
        const tri = [pointOr(args, "A", open.A), pointOr(args, "B", open.B), pointOr(args, "C", open.C)];
        const X = pointOr(args, "X", open.X);
        const s = num(args, "s");
        const orderName = String(args["order"] ?? "red").toLowerCase();
        const order = orderName === "red" ? C.RED_ORDER : orderName === "blue" ? C.BLUE_ORDER : null;
        if (!order) throw new Error(`argument "order" must be red or blue, got ${JSON.stringify(args["order"])}`);
        const start = C.lerp(tri[0], tri[1], s);
        const path = C.construct(start, tri, X, order);
        const back = path[2] ?? null;
        const gap = back ? C.dist(back, start) : null;
        return {
          order: orderName,
          from: { fraction: r6(s), point: ptOut(start) },
          path: path.map((p) => (p ? ptOut(p) : null)),
          returnsAt: frac(C.returnFraction(s, tri, X, order)),
          closingFraction: frac(C.fixedPoint(tri, X, order)),
          gap: gap === null ? null : r6(gap),
          closed: gap !== null && gap < C.CLOSE,
          note:
            "One step is a line parallel to a cevian cut by the next side. The walk is affine in s, so it has one fixed " +
            "point: the fraction where it closes into a triangle. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Two Triangles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Two Triangles position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Two Triangles position: ${why}`);
  };
  const point = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };

  const A = point("A");
  const B = point("B");
  const Cc = point("C");
  const X = point("X");
  const red = state.red;
  const blue = state.blue;
  if (!finite(red)) bad(`"red" must be a fraction of AB, got ${JSON.stringify(red)}`);
  if (!finite(blue)) bad(`"blue" must be a fraction of AB, got ${JSON.stringify(blue)}`);

  const raw = state.show;
  if (!isPlain(raw)) bad(`"show" must be an object of six true/false boxes, got ${JSON.stringify(raw)}`);
  const boxes = raw as Json;
  const show: Show = { red: false, blue: false, cevians: false, connections: false, center: false, reflection: false };
  for (const key of SHOW_KEYS) {
    const v = boxes[key];
    if (typeof v !== "boolean") bad(`"show.${key}" must be true or false, got ${JSON.stringify(v)}`);
    show[key] = v as boolean;
  }

  const s: TwoState = { A, B, C: Cc, X, red: red as number, blue: blue as number, show };
  return {
    valid: true,
    ...figure(C, s),
    result: null,
    finished: null,
    note:
      "An exploration with no win or loss: the two closed triangles are always congruent and a half turn apart, so " +
      "there is nothing to win - the closing fractions are where each dot's walk closes. The dots' own `closed` flags " +
      "are the page's, measured at the saved fractions. " + NOTE,
  };
}
