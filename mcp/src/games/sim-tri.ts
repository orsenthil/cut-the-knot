/*
 * run_game_logic actions and saved-position reader for Two Triples of Similar
 * Triangles (SimTri). Every shape, copied corner and sentence comes from the
 * page's core, sim-tri/sim-tri-core.js (copied into src/generated at build
 * time). See _shared.ts for the module shape.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type P = { x: number; y: number };
type Grid = P[][];
type Mode = "abc" | "123";
type S = { width: number; height: number; points: Grid; mode: Mode; moves: number; explored: boolean; refused: "side" | "far" | null };
type Family = { kinds: string[]; shape: string; angles: number[] | null; paired: boolean; mismatch: number; dots: string[] };
type Analysis = { rows: Family; columns: Family; slidRows: boolean; slidColumns: boolean; offBoard: string[] };
type Core = {
  WIDTH: number; HEIGHT: number; DOT: number;
  follow(a: P, b: P, c: P, e: P, f: P): P | null;
  start(): S; withPoint(s: S, i: number, j: number, p: P): S; withMode(s: S, m: string): S;
  transpose(g: Grid): Grid; pointName(i: number, j: number): string; rowName(i: number): string; columnName(j: number): string;
  kind(t: P[]): string; angles(t: P[]): number[]; mismatch(f: Grid): number;
  analyse(s: S): Analysis; describe(s: S): string; result(s: S): null;
};
const core = (): Core => (cores as unknown as Record<string, { SimTriCore: Core }>)["sim-tri"].SimTriCore;

/* The page keeps a dragged dot this far inside the board (sim-tri.js). */
const EDGE = 14;
/* The core refuses to copy a corner further than this along either axis. */
const FAR = 1e6;
/* Two corners closer than this give the core no side to copy. */
const NO_SIDE = 1e-6;
const MAX_DRAGS = 50;
const MAX_COORD = 10000;

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r4 = (v: number): number => Math.round(v * 1e4) / 1e4;
const pt = (p: P): P => ({ x: r4(p.x), y: r4(p.y) });
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y);

function point(v: unknown, label: string, limit: number): P {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" || !Number.isFinite(v.x) || !Number.isFinite(v.y)) {
    throw new Error(`${label} needs finite numbers x and y`);
  }
  if (Math.abs(v.x) > limit || Math.abs(v.y) > limit) throw new Error(`${label} is further out than ${limit} board units`);
  return { x: v.x, y: v.y };
}
/** Exactly n entries, none of them missing. */
function list(v: unknown, n: number, label: string): unknown[] {
  if (!Array.isArray(v) || v.length !== n) throw new Error(`${label} must be a list of ${n}`);
  for (let k = 0; k < n; k++) if (!(k in v)) throw new Error(`${label}[${k}] is missing`);
  return v;
}

/** The nine points, the shapes and the page's own sentence. */
function picture(C: Core, s: S) {
  const a = C.analyse(s);
  const columns = C.transpose(s.points);
  const family = (tris: Grid, f: Family, names: string[], corners: string[]) => ({
    triangles: tris.map((t, k) => ({
      name: names[k], kind: f.kinds[k], corners: t.map(pt),
      anglesDegrees: f.kinds[k] === "dot" ? null : C.angles(t).map(r4),
    })),
    sharedShape: f.shape,
    sharedAnglesDegrees: f.angles && !f.paired ? Object.fromEntries(corners.map((c, k) => [c, r4(f.angles![k])])) : null,
    twoCornersSitTogether: f.paired,
    mismatchInBoardUnits: r4(f.mismatch),
    shrunkToADot: f.dots,
  });
  const dots = a.rows.dots.concat(a.columns.dots);
  return {
    highlighted: s.mode,
    aDragChanges: s.mode === "abc" ? "the shape of the blue triangles (rows A_B_C_); the red shape is kept"
      : "the shape of the red triangles (columns X1X2X3); the blue shape is kept",
    blue: family(s.points, a.rows, [0, 1, 2].map(C.rowName), ["atA", "atB", "atC"]),
    red: family(columns, a.columns, [0, 1, 2].map(C.columnName), ["at1", "at2", "at3"]),
    slidCopies: { blue: a.slidRows, red: a.slidColumns },
    offBoard: a.offBoard,
    statusOnScreen: C.describe(s),
    verdict: dots.length
      ? `${dots.join(", ")}: shrunk to a dot (under ${C.DOT} board units), which shows no shape; a triangle of either colour can only be said to match unless it collapses to a point. The other triangles of each colour still match.`
      : "The three blue triangles are directly similar (same shape, same orientation), and so are the three red ones.",
    result: C.result(s),
  };
}

function pointIndex(C: Core, v: unknown, label: string): [number, number] {
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (C.pointName(i, j) === v) return [i, j];
  throw new Error(`${label} must be one of A1 B1 C1 A2 B2 C2 A3 B3 C3`);
}

export function actions(): GameActions {
  return {
    drag: {
      describe: "Start from the page's opening figure and apply up to 50 drags with the page's own rule. Each drag is {point: A1..C3, to: {x,y} on the 600 by 420 board (14..586, 14..406; y grows downward), mode?: \"abc\" (change the blue shape) or \"123\" (change the red shape), kept until changed}. A move with no side to copy is refused, as on the page.",
      args: '{ "drags": [ { "point": "C1", "to": { "x": 480, "y": 300 } }, { "mode": "123", "point": "A2", "to": { "x": 120, "y": 150 } } ] }',
      run: (args) => {
        const C = core();
        const drags = args.drags ?? [];
        if (!Array.isArray(drags) || drags.length > MAX_DRAGS) throw new Error(`"drags" must be a list of at most ${MAX_DRAGS}`);
        let s = C.start();
        const log = list(drags, drags.length, "drags").map((d, k) => {
          if (!isPlain(d)) throw new Error(`drags[${k}] must be an object`);
          if (d.mode !== undefined) {
            if (d.mode !== "abc" && d.mode !== "123") throw new Error(`drags[${k}].mode must be "abc" or "123"`);
            s = C.withMode(s, d.mode);
          }
          const [i, j] = pointIndex(C, d.point, `drags[${k}].point`);
          const to = point(d.to, `drags[${k}].to`, MAX_COORD);
          if (to.x < EDGE || to.y < EDGE || to.x > s.width - EDGE || to.y > s.height - EDGE) {
            throw new Error(`drags[${k}].to must stay on the board: x ${EDGE}..${s.width - EDGE}, y ${EDGE}..${s.height - EDGE}`);
          }
          const before = s.points;
          s = C.withPoint(s, i, j, to);
          const moved: string[] = [];
          s.points.forEach((row, a) => row.forEach((p, b) => { if (dist(p, before[a][b]) > 0) moved.push(C.pointName(a, b)); }));
          return { point: d.point, mode: s.mode, refused: s.refused, pointsThatMoved: moved };
        });
        return { drags: log, ...picture(C, s), state: s };
      },
    },
    third_triangle: {
      describe: "Build the theorem from scratch: give blue triangle first = [A1,B1,C1], two corners a2 and b2 of the second blue triangle (C2 follows so that it has the same shape), and the corner a3 which fixes the red shape A1A2A3 (B3 and C3 copy it). Reports the angles of the third blue triangle; it matches the first unless it shrinks to a single point.",
      args: '{ "first": [{"x":100,"y":0},{"x":180,"y":10},{"x":120,"y":70}], "a2": {"x":0,"y":100}, "b2": {"x":-10,"y":180}, "a3": {"x":60,"y":40} }',
      run: (args) => {
        const C = core();
        const first = list(args.first, 3, '"first"').map((v, k) => point(v, `first[${k}]`, MAX_COORD));
        const [A1, B1, C1] = first;
        const A2 = point(args.a2, '"a2"', MAX_COORD), B2 = point(args.b2, '"b2"', MAX_COORD), A3 = point(args.a3, '"a3"', MAX_COORD);
        if (dist(A1, B1) < NO_SIDE) throw new Error("A1 and B1 coincide, so there is no side to copy the blue shape from");
        if (dist(A1, A2) < NO_SIDE) throw new Error("A1 and A2 coincide, so there is no side to copy the red shape from");
        const C2 = C.follow(C1, A1, B1, A2, B2)!;
        const B3 = C.follow(A3, A1, A2, B1, B2)!;
        const C3 = C.follow(A3, A1, A2, C1, C2)!;
        const rows: Grid = [first, [A2, B2, C2], [A3, B3, C3]];
        const kinds = rows.map((t) => C.kind(t));
        return {
          triangles: rows.map((t, i) => ({ name: C.rowName(i), kind: kinds[i], corners: t.map(pt),
            anglesDegrees: kinds[i] === "dot" ? null : C.angles(t).map(r4) })),
          blueMismatchInBoardUnits: r4(C.mismatch(rows)),
          redMismatchInBoardUnits: r4(C.mismatch(C.transpose(rows))),
          thirdIsAPoint: kinds[2] === "dot",
          note: kinds[2] === "dot"
            ? `A3B3C3 is smaller than ${C.DOT} board units: it has (nearly) collapsed to a point, which has no shape. In complex numbers, with A2B2C2 = a*A1B1C1 + b and X3 = (1-mu)X1 + mu X2, the third is ((1-mu) + mu*a)z + mu*b, and a zero factor gives a single point.`
            : "A3B3C3 is a fixed complex mixture (1-mu)X1 + mu X2 of the first two, so it is again a turned, stretched and slid copy of A1B1C1. A mismatch of 0 means directly similar, up to rounding.",
        };
      },
    },
  };
}

/** Check a saved position and re-measure it with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported SimTri state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved SimTri position must be an object");
  const C = core();
  const open = C.start();
  if (state.width !== open.width || state.height !== open.height) throw new Error(`saved board must be ${open.width} by ${open.height}`);
  const points: Grid = list(state.points, 3, "saved points").map((row, i) =>
    list(row, 3, `saved points[${i}]`).map((p, j) => point(p, `saved point ${C.pointName(i, j)}`, FAR)));
  const { mode, moves, explored, refused } = state;
  if (mode !== "abc" && mode !== "123") throw new Error('saved mode must be "abc" or "123"');
  if (typeof moves !== "number" || !Number.isSafeInteger(moves) || moves < 0) throw new Error("saved moves must be a whole number, 0 or more");
  if (typeof explored !== "boolean") throw new Error("saved explored must be a boolean");
  if (refused !== null && refused !== "side" && refused !== "far") throw new Error('saved refused must be null, "side" or "far"');
  if ((moves > 0 || mode !== open.mode) && !explored) throw new Error("saved explored is false although the figure was changed");
  if (moves === 0 && points.some((row, i) => row.some((p, j) => dist(p, open.points[i][j]) > 1e-9))) {
    throw new Error("saved points differ from the opening figure although no move was made");
  }
  // Every drag leaves both colours directly similar (a dot counts), up to rounding.
  const size = Math.max(open.width, ...points.flat().map((p) => Math.hypot(p.x, p.y)));
  const slack = 0.5 + 1e-4 * size;
  if (!(C.mismatch(points) <= slack) || !(C.mismatch(C.transpose(points)) <= slack)) {
    throw new Error("saved points are not a figure the page can reach: the triangles of one colour do not share a shape");
  }
  // A "side" refusal stays only while some highlighted triangle has two corners together.
  const lit = mode === "abc" ? points : C.transpose(points);
  if (refused === "side" && !lit.some((t) => [0, 1, 2].some((k) => dist(t[k], t[(k + 1) % 3]) < NO_SIDE))) {
    throw new Error("saved refusal needs two corners of a highlighted triangle on top of each other");
  }
  if (refused !== null && moves === 0) throw new Error("no move can be refused on the opening figure");
  const s: S = { width: open.width, height: open.height, points, mode, moves, explored, refused };
  return {
    stateVersion, board: { width: s.width, height: s.height }, moves, explored, lastMoveRefused: refused,
    ...picture(C, s),
    note: "This is a demonstration with no win or loss. Points are in board units, y downward; angles are unsigned, in the order of the corners. Ask what stays the same as a dot moves before explaining why.",
  };
}
