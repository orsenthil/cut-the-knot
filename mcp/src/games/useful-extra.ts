/*
 * run_game_logic actions and saved-position reader for Useful Extra.
 *
 * Four congruent right-angled triangles sit on the sides of the square
 * ABCD. Their right-angle corners M, N, P and Q each slide on the circle
 * whose diameter is its side (Thales: the angle there stays right), and
 * dragging any one determines the other three by quarter turns, so M, N, P
 * and Q always lie on one straight line through the centre. The optional
 * "extra" construction adds R and S (parallelograms on BC and DA) and the
 * feet U and V, giving the squares PRMS and NUQV.
 *
 * Every number below comes from the game's real core
 * (useful-extra/useful-extra-core.js, copied into src/generated/cores/ at
 * build time). See _shared.ts for the shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Movable = "M" | "N" | "P" | "Q";
type Options = { names: boolean; extra: boolean };

type CoreState = {
  M: Point; N: Point; P: Point; Q: Point;
  options: Options;
  explored: boolean;
} & Record<Movable, Point>;

type Geometry = {
  A: Point; B: Point; C: Point; D: Point;
  M: Point; N: Point; P: Point; Q: Point;
  R: Point; S: Point; U: Point; V: Point;
  center: Point;
  half: number;
  circles: Record<Movable, { c: Point; r: number }>;
  linePair: string;
  lineEnds: Point[];
  extraSegments: { a: string; b: string; p: Point; q: Point }[];
  outerSquare: Point[];
  innerSquare: Point[];
  corners: Record<Movable, number>;
} & Record<Movable, Point>;

interface Core {
  A: Point; B: Point; C: Point; D: Point;
  CENTER: Point; HALF: number; SIDE: number;
  WHICH: Movable[];
  start(options: { names?: boolean; extra?: boolean }): CoreState;
  move(state: CoreState, which: string, target: Point): CoreState;
  setOption(state: CoreState, name: string, value: boolean): CoreState;
  geometry(state: CoreState): Geometry;
  describe(state: CoreState): string;
  dist(p: Point, q: Point): number;
  sub(p: Point, q: Point): Point;
  dot(p: Point, q: Point): number;
  cross(p: Point, q: Point): number;
  midpoint(p: Point, q: Point): Point;
}

const core = (): Core =>
  (cores as unknown as Record<string, { UsefulExtraCore: Core }>)["useful-extra"].UsefulExtraCore;

const r4 = (v: number) => Math.round(v * 1e4) / 1e4 + 0;
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0;
const xy = (p: Point): Point => ({ x: r4(p.x), y: r4(p.y) });
const nearPt = (K: Core, p: Point, q: Point, tol: number) => K.dist(p, q) < tol;

/** Accept [x, y] or { x, y }; the page saves objects, JSON args are arrays. */
function readPoint(value: unknown, label: string): Point {
  let x: number, y: number;
  if (Array.isArray(value) && value.length === 2) {
    x = Number(value[0]); y = Number(value[1]);
  } else if (value && typeof value === "object") {
    const o = value as Json;
    x = Number(o.x); y = Number(o.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} must have finite numeric x and y`);
  }
  return { x, y };
}

function readWhich(args: Json, fallback: Movable = "M"): Movable {
  if (args.which === undefined || args.which === null) return fallback;
  if (typeof args.which !== "string" || (core().WHICH as string[]).indexOf(args.which) < 0) {
    throw new Error('argument "which" must be one of M, N, P, Q');
  }
  return args.which as Movable;
}

function readBool(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** Flat args win over a nested `options` object, as the page saves one. */
function readOptions(args: Json, extraDefault: boolean): Options {
  const nested = args.options && typeof args.options === "object" ? args.options as Json : null;
  if (args.options !== undefined && args.options !== null && !nested) {
    throw new Error('argument "options" must be an object like { "names": true, "extra": true }');
  }
  return {
    names: readBool(args, "names", nested ? readBool(nested, "names", false) : false),
    extra: readBool(args, "extra", nested ? readBool(nested, "extra", extraDefault) : extraDefault),
  };
}

/** The opening picture, dragged (as the page drags) if a target is given. */
function placed(args: Json, extraDefault = false) {
  const K = core();
  const which = readWhich(args);
  let s = K.start(readOptions(args, extraDefault));
  const moved = args.target !== undefined && args.target !== null;
  if (moved) s = K.move(s, which, readPoint(args.target, "target"));
  return { state: s, which, moved };
}

const sortedSides = (K: Core, p: Point, q: Point, r: Point) =>
  [K.dist(p, q), K.dist(q, r), K.dist(r, p)].sort((a, b) => a - b);
const sameSides = (a: number[], b: number[]) =>
  a.every((v, i) => Math.abs(v - b[i]) < 1e-5);

function isSquare(K: Core, sq: Point[]): boolean {
  const sides = [0, 1, 2, 3].map((i) => K.dist(sq[i], sq[(i + 1) % 4]));
  if (sides[0] < 1e-6) return false; // shrunk to a point: not a square to name
  const cornersRight = [0, 1, 2, 3].every((i) =>
    Math.abs(K.dot(K.sub(sq[(i + 1) % 4], sq[i]), K.sub(sq[(i + 3) % 4], sq[i]))) < 1e-3);
  return sides.every((v) => Math.abs(v - sides[0]) < 1e-5)
    && Math.abs(K.dist(sq[0], sq[2]) - K.dist(sq[1], sq[3])) < 1e-5
    && cornersRight;
}

/** What the core says about one picture: right angles, congruence, the line, the extra squares. */
function reading(K: Core, s: CoreState) {
  const g = K.geometry(s);
  const [shortLeg, longLeg] = [K.dist(g.A, g.M), K.dist(g.B, g.M)].sort((a, b) => a - b);
  const tris = [
    sortedSides(K, g.A, g.B, g.M), sortedSides(K, g.B, g.C, g.N),
    sortedSides(K, g.C, g.D, g.P), sortedSides(K, g.D, g.A, g.Q),
  ];
  const inside = (p: Point) => p.x > g.A.x && p.x < g.C.x && p.y > g.A.y && p.y < g.C.y;
  const inM = inside(g.M), inN = inside(g.N), inP = inside(g.P), inQ = inside(g.Q);
  const ends = g.lineEnds;
  const lineLen = K.dist(ends[0], ends[1]);
  let angleDegrees: number | null = null;
  let throughCentre: boolean | null = null;
  if (lineLen > 1e-9) {
    let deg = Math.atan2(ends[1].y - ends[0].y, ends[1].x - ends[0].x) * 180 / Math.PI;
    while (deg < 0) deg += 180;
    while (deg >= 180) deg -= 180;
    angleDegrees = r3(deg);
    throughCentre = Math.abs(K.cross(K.sub(ends[1], ends[0]), K.sub(g.center, ends[0]))) < 1e-4;
  }
  const diagLen = K.dist(g.M, g.P);
  const squaresShareCentre =
    nearPt(K, K.midpoint(g.P, g.M), g.center, 1e-6) && nearPt(K, K.midpoint(g.R, g.S), g.center, 1e-6)
    && nearPt(K, K.midpoint(g.N, g.Q), g.center, 1e-6) && nearPt(K, K.midpoint(g.U, g.V), g.center, 1e-6);
  return {
    points: { M: xy(g.M), N: xy(g.N), P: xy(g.P), Q: xy(g.Q) },
    extraPoints: { R: xy(g.R), S: xy(g.S), U: xy(g.U), V: xy(g.V) },
    centre: xy(g.center),
    legs: {
      short: r4(shortLeg), long: r4(longLeg),
      squaresSum: r4(shortLeg * shortLeg + longLeg * longLeg),
      side: K.SIDE,
    },
    rightAngles: {
      allRight: K.WHICH.every((w) => Math.abs(g.corners[w]) < 1e-4),
      dotProducts: { M: r4(g.corners.M), N: r4(g.corners.N), P: r4(g.corners.P), Q: r4(g.corners.Q) },
    },
    onDiameterCircles: K.WHICH.every((w) => Math.abs(K.dist(g[w], g.circles[w].c) - g.circles[w].r) < 1e-6),
    trianglesCongruent: tris.every((t) => sameSides(t, tris[0])),
    collinear: Math.abs(K.cross(K.sub(g.N, g.M), K.sub(g.P, g.M))) < 1e-4
      && Math.abs(K.cross(K.sub(g.N, g.M), K.sub(g.Q, g.M))) < 1e-4,
    line: {
      pair: g.linePair,
      throughCentre,
      angleDegrees,
      note: "Screen y points down, and a line's angle is taken between 0 and 180 degrees.",
    },
    centreSymmetry: squaresShareCentre,
    insideSquare: { M: inM, N: inN, P: inP, Q: inQ },
    insidePair: inM === inP && inN === inQ && inM !== inN
      ? (inM ? "M and P" : "N and Q")
      : "none",
    extraConstruction: {
      outerSquare: {
        corners: "P, R, M, S",
        side: r4(K.dist(g.outerSquare[0], g.outerSquare[1])),
        isSquare: isSquare(K, g.outerSquare),
      },
      innerSquare: {
        corners: "N, U, Q, V",
        side: r4(K.dist(g.innerSquare[0], g.innerSquare[1])),
        isSquare: isSquare(K, g.innerSquare),
      },
      squaresShareCentre,
      correspondingSidesParallel: [0, 1, 2, 3].every((i) =>
        Math.abs(K.cross(
          K.sub(g.outerSquare[(i + 1) % 4], g.outerSquare[i]),
          K.sub(g.innerSquare[(i + 1) % 4], g.innerSquare[i]))) < 1e-3),
      diagonalsLieOnSameLine: diagLen > 1e-9
        ? Math.abs(K.cross(K.sub(g.M, g.P), K.sub(g.N, g.P))) < 1e-3
        : null,
      mirroredTriangles: {
        BCR_mirrors_BNC: sameSides(sortedSides(K, g.B, g.C, g.R), sortedSides(K, g.B, g.C, g.N)),
        ADS_mirrors_DAQ: sameSides(sortedSides(K, g.A, g.D, g.S), sortedSides(K, g.D, g.A, g.Q)),
      },
      extraSegments: g.extraSegments.map((e) => `${e.a}-${e.b}`),
    },
    status: K.describe(s),
  };
}

export function actions(): GameActions {
  return {
    drag: {
      describe:
        "Drag one right-angle corner (\"which\": M, N, P or Q) towards a target [x, y] on the page's 440 by 400 board (y down); the core projects it onto the circle with diameter its side of the square and the other three follow by quarter turns. Reports all four corners, the common leg lengths a and b with a² + b² = 200², the four right angles, and the angle of the line through M, N, P and Q.",
      args: '{ "which": "M", "target": [60, 120] }',
      run: (args) => {
        const K = core();
        const { state: s, which, moved } = placed(args);
        const g = K.geometry(s);
        const rd = reading(K, s);
        return {
          which,
          moved,
          target: moved ? xy(readPoint(args.target, "target")) : null,
          placed: xy(s[which]),
          points: rd.points,
          square: { A: xy(g.A), B: xy(g.B), C: xy(g.C), D: xy(g.D) },
          options: s.options,
          reading: rd,
          note: `${which} is projected onto its diameter circle, exactly as the page projects a drag, and the other corners follow by quarter turns.`,
        };
      },
    },
    extra_construction: {
      describe:
        "Switch the extra construction on for a placed (or opening) picture and report R and S, the feet U and V, the squares PRMS and NUQV sharing the centre, their mirrored triangles BCR/BNC and ADS/DAQ, and the dashed segments drawn. The line through M, N, P and Q is one diagonal direction of both squares.",
      args: '{ "which": "N", "target": [300, 240], "extra": true }',
      run: (args) => {
        const K = core();
        const { state: placedState, which, moved } = placed(args, true);
        const s = K.setOption(placedState, "extra", true);
        const g = K.geometry(s);
        const rd = reading(K, s);
        return {
          which,
          moved,
          placed: xy(s[which]),
          points: rd.points,
          extraPoints: rd.extraPoints,
          square: { A: xy(g.A), B: xy(g.B), C: xy(g.C), D: xy(g.D) },
          options: s.options,
          extraConstruction: rd.extraConstruction,
          reading: rd,
          note: K.describe(s),
        };
      },
    },
  };
}

/** The fields the page saved with Track.state, plus a fresh core reading of them. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported useful-extra stateVersion ${stateVersion}; expected 1`);
  }
  const K = core();
  const savedOptions = state.options && typeof state.options === "object"
    ? state.options as Json : {};
  if (state.options !== undefined && state.options !== null
    && !(state.options && typeof state.options === "object")) {
    throw new Error('saved "options" must be an object like { "names": true, "extra": true }');
  }
  for (const key of ["names", "extra"]) {
    if (savedOptions[key] !== undefined && typeof savedOptions[key] !== "boolean") {
      throw new Error(`saved option "${key}" must be true or false`);
    }
  }
  const options: Options = {
    names: savedOptions.names === true,
    extra: savedOptions.extra === true,
  };

  // One movable corner (the page saves all four) determines the picture:
  // rebuild it from the first one saved, projected as a drag is projected.
  let rebuiltFrom: Movable | null = null;
  let seed: Point | null = null;
  for (const w of K.WHICH) {
    if (state[w] !== undefined && state[w] !== null) {
      rebuiltFrom = w;
      seed = readPoint(state[w], w);
      break;
    }
  }
  if (!rebuiltFrom || !seed) {
    throw new Error("saved useful-extra position needs at least one of M, N, P, Q");
  }
  const s = K.move(K.start(options), rebuiltFrom, seed);
  const g = K.geometry(s);
  const rd = reading(K, s);

  // Every saved point that is present, checked against the rebuilt picture.
  const saved = (label: string, rebuilt: Point): Point | null => {
    if (state[label] === undefined || state[label] === null) return null;
    return readPoint(state[label], label);
  };
  let maxDeviation: number | null = null;
  const checkSaved = (label: string, rebuilt: Point) => {
    const p = saved(label, rebuilt);
    if (p) maxDeviation = Math.max(maxDeviation ?? 0, K.dist(p, rebuilt));
    return p;
  };
  const savedA = checkSaved("A", g.A), savedB = checkSaved("B", g.B);
  const savedC = checkSaved("C", g.C), savedD = checkSaved("D", g.D);
  const savedMovable = Object.fromEntries(K.WHICH.map((w) => [w, checkSaved(w, g[w])]));
  const savedR = checkSaved("R", g.R), savedS = checkSaved("S", g.S);
  const savedU = checkSaved("U", g.U), savedV = checkSaved("V", g.V);

  return {
    stateVersion,
    A: savedA ? xy(savedA) : xy(g.A),
    B: savedB ? xy(savedB) : xy(g.B),
    C: savedC ? xy(savedC) : xy(g.C),
    D: savedD ? xy(savedD) : xy(g.D),
    M: savedMovable.M ? xy(savedMovable.M as Point) : xy(g.M),
    N: savedMovable.N ? xy(savedMovable.N as Point) : xy(g.N),
    P: savedMovable.P ? xy(savedMovable.P as Point) : xy(g.P),
    Q: savedMovable.Q ? xy(savedMovable.Q as Point) : xy(g.Q),
    R: savedR ? xy(savedR) : null,
    S: savedS ? xy(savedS) : null,
    U: savedU ? xy(savedU) : null,
    V: savedV ? xy(savedV) : null,
    options,
    rebuiltFrom,
    maxSavedDeviation: maxDeviation === null ? null : r4(maxDeviation),
    savedMatchesCore: maxDeviation === null ? null : maxDeviation < 1e-6,
    reading: rd,
    note: `Rebuilt from ${rebuiltFrom} alone: the other corners follow by quarter turns, and the saved points are compared with the rebuilt ones.`,
  };
}
