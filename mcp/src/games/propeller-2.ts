/*
 * run_game_logic actions and saved-position reader for the Asymmetric
 * Propeller.
 *
 * Everything is computed with the game's real core
 * (propeller-2/propeller-2-core.js, copied into src/generated/cores/ at build
 * time as cores["propeller-2"]). Six points: a triangle A0 A1 A2, and at each
 * corner a point P_i. L_i is P_i under the one similarity centred at A_i that
 * sends A_(i+1) to A_(i+2), M_i is the midpoint of P_(i+1) L_i, and the blue
 * triangle M0 M1 M2 is always similar to A0 A1 A2 -- with the matching shifted
 * by one: M0 matches A2, M1 matches A0, M2 matches A1. Coordinates are the
 * page's board units: x to the right, y downwards, canvas 500 x 400. Nothing
 * is won or lost. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Complex { re: number; im: number; }
interface PropState {
  width: number;
  height: number;
  randoms: number[];
  A: Pt[];
  P: Pt[];
  moves: number;
}
interface PropPicture {
  A: Pt[];
  P: Pt[];
  L: Pt[];
  M: Pt[];
  G: Pt;
  original: Pt[];
  blades: Pt[][];
  blue: Pt[][];
}
interface PropMove {
  type: string;
  name?: string;
  point?: Pt;
  randoms?: number[];
}
interface StartOptions {
  width?: number;
  height?: number;
  random?: () => number;
  randoms?: number[];
}

interface Propeller2CoreType {
  WIDTH: number;
  HEIGHT: number;
  EDGE: number;
  HANDLES: string[];
  start(options?: StartOptions): PropState;
  move(state: PropState, m: PropMove): PropState | null;
  legalMoves(state: PropState): { type: string; name?: string }[];
  result(state: PropState): string | null;
  compute(state: PropState): PropPicture | null;
  updatePoint(p: Pt, a: Pt, b: Pt, c: Pt): Pt | null;
  pointAway(a: Pt, b: Pt, c: Pt): Pt;
  centroid(points: Pt[]): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  signedAngle(o: Pt, p: Pt, q: Pt): number;
  rotate(o: Pt, p: Pt, angle: number, dir: number): Pt;
  orientation(o: Pt, p: Pt, q: Pt): number;
  clampPoint(p: Pt, width: number, height: number): Pt;
  distance(p: Pt, q: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): Propeller2CoreType => {
  const entry = (cores as unknown as Record<string, { Propeller2Core: Propeller2CoreType } | undefined>)["propeller-2"];
  if (!entry?.Propeller2Core) {
    throw new Error(
      'the generated cores have no "propeller-2" entry yet: add ' +
      '"propeller-2/propeller-2-core.js": ["Propeller2Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.Propeller2Core;
};

const HANDLES = ["A0", "A1", "A2", "P0", "P1", "P2"];
const DEFAULT_RANDOMS = [0.2, 0.6, 0.55, 0.5, 0.35, 0.7];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt, f: (v: number) => number = r3): Json | null =>
  finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;

const NOTE =
  "Board units: x to the right, y downwards, canvas 500 x 400. A0 A1 A2 is the original triangle and P0 P1 P2 the attached " +
  "points; L_i is P_i under the similarity centred at A_i sending A_(i+1) to A_(i+2), and M_i is the midpoint of P_(i+1) L_i. " +
  "The blue triangle M0 M1 M2 is always similar to A0 A1 A2, but matched with a shift: M0 matches A2, M1 matches A0, M2 matches A1. " +
  "Complex ratios are quotients of point differences (to - from); because y points down, a positive turn is clockwise on screen.";

const sub = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y });

/** (u.x + i u.y) / (v.x + i v.y), or null when v is the zero vector. */
const quotient = (u: Pt, v: Pt): Complex | null => {
  const d = v.x * v.x + v.y * v.y;
  if (!d) return null;
  return { re: (u.x * v.x + u.y * v.y) / d, im: (u.y * v.x - u.x * v.y) / d };
};

const complexJson = (c: Complex | null): Json | null =>
  c === null
    ? null
    : {
      re: r6(c.re),
      im: r6(c.im),
      length: r6(Math.hypot(c.re, c.im)),
      turnDegrees: r6((Math.atan2(c.im, c.re) * 180) / Math.PI),
    };

/** The picture the core computes from a position, rounded for reading. */
function summary(s: PropState, pic: PropPicture): Json {
  // k_i sends A_(i+1) - A_i to A_(i+2) - A_i, so it is the similarity at A_i.
  const k = [0, 1, 2].map((i) =>
    quotient(sub(pic.A[(i + 2) % 3], pic.A[i]), sub(pic.A[(i + 1) % 3], pic.A[i])));
  const ratioM1M0 = quotient(sub(pic.M[1], pic.M[0]), sub(pic.A[0], pic.A[2]));
  const ratioM2M0 = quotient(sub(pic.M[2], pic.M[0]), sub(pic.A[1], pic.A[2]));
  const gap = ratioM1M0 && ratioM2M0
    ? Math.hypot(ratioM1M0.re - ratioM2M0.re, ratioM1M0.im - ratioM2M0.im)
    : null;
  // L_i should be k_i times (P_i - A_i) from A_i.
  const bladeErrors = [0, 1, 2].map((i) => {
    const ki = k[i];
    if (!ki) return null;
    const from = sub(pic.P[i], pic.A[i]);
    const to = sub(pic.L[i], pic.A[i]);
    return Math.hypot(
      to.x - (ki.re * from.x - ki.im * from.y),
      to.y - (ki.re * from.y + ki.im * from.x),
    );
  });
  const product = k.reduce<Complex>(
    (a, c) => (c ? { re: a.re * c.re - a.im * c.im, im: a.re * c.im + a.im * c.re } : a),
    { re: 1, im: 0 },
  );
  return {
    width: s.width,
    height: s.height,
    moves: s.moves,
    triangles: {
      original: pic.original.map((p) => pt(p)),
      attached: pic.blades.map((t) => t.map((p) => pt(p))),
      blue: pic.M.map((p) => pt(p)),
    },
    midpoints: pic.M.map((p) => pt(p)),
    images: pic.L.map((p) => pt(p)),
    centroid: pt(pic.G),
    similarity: {
      matching: "M0 matches A2, M1 matches A0, M2 matches A1",
      sameShape: gap !== null && gap < 1e-9,
      ratioGap: gap === null ? null : r6(gap),
      scale: ratioM1M0 ? r6(Math.hypot(ratioM1M0.re, ratioM1M0.im)) : null,
      turnDegrees: ratioM1M0 ? r6((Math.atan2(ratioM1M0.im, ratioM1M0.re) * 180) / Math.PI) : null,
      attachedSimilar: bladeErrors.every((e) => e !== null && e < 1e-9),
      worstAttachedError: bladeErrors.every((e) => e !== null)
        ? r6(Math.max(...(bladeErrors as number[])))
        : null,
      factorsProduct: complexJson(product),
    },
    complexRatios: {
      "(M1-M0)/(A0-A2)": complexJson(ratioM1M0),
      "(M2-M0)/(A1-A2)": complexJson(ratioM2M0),
      "(A2-A0)/(A1-A0)": complexJson(k[0]),
    },
  };
}

/** Six [x, y] pairs in the order A0, A1, A2, P0, P1, P2. */
function pointPairs(raw: unknown): [number, number][] {
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`argument "points" must be 6 [x, y] pairs in the order A0, A1, A2, P0, P1, P2, got ${JSON.stringify(raw)}`);
  }
  return raw.map((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    return [v[0] as number, v[1] as number];
  });
}

function randomsFrom(raw: unknown): number[] {
  if (raw === undefined || raw === null) return DEFAULT_RANDOMS;
  if (!Array.isArray(raw) || raw.length !== 6 || !raw.every(finite)) {
    throw new Error(`argument "randoms" must be 6 numbers, got ${JSON.stringify(raw)}`);
  }
  return raw as number[];
}

function sizeFrom(C: Propeller2CoreType, args: Json): { width: number; height: number } {
  const width = num(args, "width", C.WIDTH);
  const height = num(args, "height", C.HEIGHT);
  if (width <= 0 || height <= 0) throw new Error(`"width" and "height" must be positive, got ${width} by ${height}`);
  return { width, height };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Draw the whole propeller from six points, given as [x, y] pairs in the order A0, A1, A2, P0, P1, P2 on the board. Returns the three images L_i, the three midpoints M_i, and the complex ratios showing that the blue triangle M0 M1 M2 is similar to A0 A1 A2 with M0 matching A2, M1 matching A0 and M2 matching A1.",
      args: '{ "points": [[250, 120], [340, 250], [170, 260], [250, 60], [350, 300], [130, 240]] }',
      run: (args) => {
        const C = core();
        const { width, height } = sizeFrom(C, args);
        const base = C.start({ width, height, randoms: DEFAULT_RANDOMS });
        const placed = pointPairs(args["points"]).map(([x, y]) => C.clampPoint({ x, y }, width, height));
        const s: PropState = { ...base, A: placed.slice(0, 3), P: placed.slice(3, 6), moves: 0 };
        const pic = C.compute(s);
        if (!pic) throw new Error("those six points have no picture: two A corners coincide");
        return { ...summary(s, pic), note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the opening propeller (six random draws, or give `randoms`), drag one of A0, A1, A2, P0, P1, P2 to board x, y. Returns the dragged point before and after and the picture, including whether the blue midpoint triangle still has the original's shape with the shifted matching.",
      args: '{ "point": "P1", "x": 300, "y": 180 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!C.HANDLES.includes(name)) {
          throw new Error(`argument "point" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const { width, height } = sizeFrom(C, args);
        const before = C.start({ width, height, randoms: randomsFrom(args["randoms"]) });
        const after = C.move(before, { type: "point", name, point: { x, y } });
        if (!after) throw new Error(`dragging ${name} to (${x}, ${y}) is refused: it would put two A corners on one spot`);
        const beforePic = C.compute(before);
        const afterPic = C.compute(after);
        if (!beforePic || !afterPic) throw new Error("the core could not compute the picture");
        const index = C.HANDLES.indexOf(name);
        const pointOf = (pic: PropPicture): Pt => (index < 3 ? pic.A[index] : pic.P[index - 3]);
        return {
          dragged: name,
          from: pt(pointOf(beforePic)),
          to: pt(pointOf(afterPic)),
          before: { midpoints: beforePic.M.map((p) => pt(p)) },
          after: summary(after, afterPic),
          note: "A drag is kept on the board with the core's two-pixel margin; a drag that would put two A corners on one spot is refused. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Asymmetric Propeller state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Asymmetric Propeller position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Asymmetric Propeller position: ${why}`);
  };
  const width = state.width;
  const height = state.height;
  if (!finite(width) || width <= 0) bad(`"width" must be a positive number, got ${JSON.stringify(width)}`);
  if (!finite(height) || height <= 0) bad(`"height" must be a positive number, got ${JSON.stringify(height)}`);
  const randoms = state.randoms;
  if (!Array.isArray(randoms) || randoms.length !== 6 || !randoms.every(finite)) {
    bad(`"randoms" must be 6 finite numbers, got ${JSON.stringify(randoms)}`);
  }
  const moves = state.moves;
  if (!finite(moves) || moves < 0) bad(`"moves" must be a number of moves, got ${JSON.stringify(moves)}`);
  const points = (key: string): Pt[] => {
    const v = state[key];
    if (!Array.isArray(v) || v.length !== 3) bad(`"${key}" must be 3 points, got ${JSON.stringify(v)}`);
    return (v as unknown[]).map((p, i) => {
      if (!isPlain(p) || !finite(p.x) || !finite(p.y)) {
        bad(`"${key}[${i}]" must be a point with finite x and y, got ${JSON.stringify(p)}`);
      }
      const q = p as Json;
      return { x: q.x as number, y: q.y as number };
    });
  };
  const s: PropState = {
    width: width as number,
    height: height as number,
    randoms: randoms as number[],
    A: points("A"),
    P: points("P"),
    moves: moves as number,
  };
  const pic = C.compute(s);
  if (!pic) bad("two A corners coincide, so the similarity has no image");
  return {
    valid: true,
    ...summary(s, pic as PropPicture),
    randoms: s.randoms.map((v) => r3(v)),
    result: null,
    finished: null,
    note: "An exploration with no win or loss. " + NOTE,
  };
}
