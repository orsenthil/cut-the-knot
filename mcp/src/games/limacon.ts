/*
 * run_game_logic actions and saved-position reader for Limaçon.
 *
 * Everything is computed with the game's real core
 * (limacon/limacon-core.js, copied into src/generated/cores/ at build time as
 * cores["limacon"]). Four lines, each through two draggable dots, taken three
 * at a time make four triangles; their four circumcircles all pass through one
 * point M (Miquel's theorem), and their four centres lie on Johnson's circle,
 * which also passes through M. The curve the page draws is the cardioid
 * z(t) = K0 - 2 K1 t + K2 t^2: |K1| = |K2| is Johnson's radius, K0 is its
 * centre, the cusp is M, and it touches all four triangle circles. Coordinates
 * are the page's board units: x to the right, y downwards, canvas 400 x 250.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Circle { c: Pt; r: number; }
interface Cardioid { a: Pt; b: Pt; c: Pt; cusp: Pt; }
interface View { x: number; y: number; width: number; height: number; }

interface LimaconState {
  points: Pt[];
  explored: boolean;
}

interface Geometry {
  lines: Pt[][];
  circles: Circle[];
  johnson: Circle | null;
  miquel: Pt | null;
  coefficients: Pt[] | null;
  cardioid: Cardioid | null;
}

interface LimaconCoreType {
  VIEW: View;
  N_LINES: number;
  SAMPLES: number;
  POINTS: number[][];
  start(): LimaconState;
  reset(state: LimaconState | null): LimaconState;
  movePoint(state: LimaconState, index: number, p: Pt): LimaconState;
  clampToView(p: Pt): Pt;
  lines(state: LimaconState): Pt[][];
  reflectionOfOrigin(a: Pt, b: Pt): Pt;
  intersectLines(p1: Pt, p2: Pt, q1: Pt, q2: Pt): Pt | null;
  circumcircle(a: Pt, b: Pt, c: Pt): Circle | null;
  intersectCircles(c1: Circle, c2: Circle): Pt[];
  coefficients(ls: Pt[][]): Pt[] | null;
  cardioid(K: Pt[] | null): Cardioid | null;
  cuspOf(card: Cardioid): Pt;
  cardioidPoint(card: Cardioid, t: Pt): Pt;
  cardioidPath(card: Cardioid, steps?: number): Pt[];
  geometry(state: LimaconState): Geometry;
  describe(state: LimaconState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LimaconCoreType => {
  const entry = (cores as unknown as Record<string, { LimaconCore: LimaconCoreType } | undefined>)["limacon"];
  if (!entry?.LimaconCore) {
    throw new Error(
      'the generated cores have no "limacon" entry yet: add ' +
      '"limacon/limacon-core.js": ["LimaconCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LimaconCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt3 = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const pt6 = (p: Pt): Pt => ({ x: r6(p.x), y: r6(p.y) });
const abs = (p: Pt): number => Math.hypot(p.x, p.y);
const gap = (p: Pt, q: Pt): number => Math.hypot(p.x - q.x, p.y - q.y);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const circleOut = (c: Circle) => ({ centre: pt3(c.c), radius: r3(c.r) });
/** How far a point is from a circle's edge: |distance from the centre - r|. */
const offCircle = (p: Pt, c: Circle): number => Math.abs(gap(p, c.c) - c.r);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250. M is the one point all four triangle circles share; " +
  "Johnson's circle goes through their four centres and through M; the curve is the cardioid z(t) = K0 - 2 K1 t + K2 t^2 " +
  "with |K1| = |K2| = Johnson's radius, K0 at its centre and the cusp at M. The gaps are distances in board units, " +
  "so a value near zero is the theorem holding to rounding error.";

/** The picture the core computes from a position, rounded for reading. */
function summary(C: LimaconCoreType, g: Geometry, s: LimaconState): Json {
  const M = g.miquel;
  const J = g.johnson;
  const K = g.coefficients;
  const card = g.cardioid;
  const worstOff = (p: Pt, circles: Circle[]): number | null =>
    circles.length ? r6(Math.max(...circles.map((c) => offCircle(p, c)))) : null;
  const worstCentreOff = (circle: Circle, circles: Circle[]): number | null =>
    circles.length ? r6(Math.max(...circles.map((c) => Math.abs(gap(c.c, circle.c) - circle.r)))) : null;
  const complete = g.circles.length === C.N_LINES && !!J && !!M;
  return {
    points: s.points.map(pt3),
    lines: g.lines.map((l) => l.map(pt3)),
    triangleCircles: g.circles.map(circleOut),
    miquel: M ? pt3(M) : null,
    johnson: J ? circleOut(J) : null,
    miquelWorstOffAnyCircle: M ? worstOff(M, g.circles) : null,
    centreWorstOffJohnson: J ? worstCentreOff(J, g.circles) : null,
    miquelOffJohnson: M && J ? r6(offCircle(M, J)) : null,
    coefficients: K ? { K0: pt6(K[0]), K1: pt6(K[1]), K2: pt6(K[2]) } : null,
    absK1: K ? r6(abs(K[1])) : null,
    absK2: K ? r6(abs(K[2])) : null,
    k0ToJohnsonCentre: K && J ? r6(gap(K[0], J.c)) : null,
    cardioid: card ? { a: pt6(card.a), b: pt6(card.b), c: pt6(card.c) } : null,
    cusp: card ? pt6(card.cusp) : null,
    cuspToMiquel: card && M ? r6(gap(card.cusp, M)) : null,
    complete,
    status: complete ? C.describe(s) : null,
  };
}

/** The few landmarks a single drag changes, for before/after comparison. */
function landmarks(g: Geometry) {
  return {
    miquel: g.miquel ? pt3(g.miquel) : null,
    johnson: g.johnson ? circleOut(g.johnson) : null,
    cusp: g.cardioid ? pt3(g.cardioid.cusp) : null,
    triangleCircles: g.circles.length,
  };
}

/** Eight [x, y] pairs as the page's dots, each clamped to the canvas as a drag is. */
function stateFromPoints(C: LimaconCoreType, args: Json): LimaconState {
  const raw = args["points"];
  let s = C.start();
  if (raw === undefined || raw === null) return s;
  if (!Array.isArray(raw) || raw.length !== C.N_LINES * 2) {
    throw new Error(
      `argument "points" must be ${C.N_LINES * 2} [x, y] pairs (two dots per line), got ${JSON.stringify(raw)}`,
    );
  }
  (raw as unknown[]).forEach((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every((n) => typeof n === "number" && Number.isFinite(n))) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    const [x, y] = v as number[];
    s = C.movePoint(s, i, { x, y });
  });
  return s;
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Draw four lines through eight dots (two dots per line, clamped to the canvas as a drag is) and return the picture the core computes: the four circumcircles of the triangles the lines make, the Miquel point M they share, Johnson's circle through the four centres (which also passes through M), and the cardioid coefficients K0, K1, K2 with its cusp. Omit `points` for the opening position.",
      args: '{ "points": [[324, 10], [200, 240], [360, 10], [40, 240], [10, 62], [390, 175], [10, 125], [390, 100]] }',
      run: (args) => {
        const C = core();
        const s = stateFromPoints(C, args);
        return { ...summary(C, C.geometry(s), s), note: NOTE };
      },
    },

    drag_dot: {
      describe:
        "Drag one dot (index 0 to 7, in line order) to board x, y from the opening picture, and compare the Miquel point, Johnson's circle and the cardioid's cusp before and after. The page clamps a dot to the canvas, so `to` is where it actually landed and `clamped` says whether x or y had to move.",
      args: '{ "index": 0, "x": 324, "y": 10 }',
      run: (args) => {
        const C = core();
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index >= C.N_LINES * 2) {
          throw new Error(`argument "index" must be a whole number from 0 to ${C.N_LINES * 2 - 1}, got ${JSON.stringify(args.index)}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.movePoint(before, index, { x, y });
        const to = after.points[index];
        return {
          dot: index,
          line: Math.floor(index / 2) + 1,
          from: pt3(before.points[index]),
          to: pt3(to),
          clamped: to.x !== x || to.y !== y,
          before: landmarks(C.geometry(before)),
          after: landmarks(C.geometry(after)),
          status: C.describe(after),
          note: "Each pair of dots pins one line; dragging a dot turns its line and every circle and the curve follow. " + NOTE,
        };
      },
    },
  };
}

interface Saved {
  points: Pt[];
  circles: boolean;
  explored: boolean;
}

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v)) {
    throw new Error(`saved Limaçon position: ${what} must be a point with x and y, got ${JSON.stringify(v)}`);
  }
  const { x, y } = v;
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`saved Limaçon position: ${what} must have finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** Rebuild the plain-data state the page saved, refusing anything the page could not have saved. */
function savedState(C: LimaconCoreType, state: Json): Saved {
  const bad = (why: string): never => {
    throw new Error(`saved Limaçon position: ${why}`);
  };
  const raw = state.points;
  if (!Array.isArray(raw) || raw.length !== C.N_LINES * 2) {
    bad(`"points" must be ${C.N_LINES * 2} dots (two per line), got ${JSON.stringify(raw)}`);
  }
  const points = (raw as unknown[]).map((v, i) => {
    const p = savedPt(v, `points[${i}]`);
    if (p.x < C.VIEW.x + 2 || p.x > C.VIEW.x + C.VIEW.width || p.y < C.VIEW.y || p.y > C.VIEW.y + C.VIEW.height - 2) {
      bad(`points[${i}] (${p.x}, ${p.y}) is off the canvas; the page clamps dots to x 2..${C.VIEW.width} and y 0..${C.VIEW.height - 2}`);
    }
    return p;
  });
  const flag = (key: string): boolean => {
    const v = state[key];
    if (typeof v === "boolean") return v;
    return bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
  };
  return { points, circles: flag("circles"), explored: flag("explored") };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Limaçon state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Limaçon position must be an object with points, circles and explored");
  const C = core();
  const saved = savedState(C, state);
  const s: LimaconState = { points: saved.points, explored: saved.explored };
  const g = C.geometry(s);
  const complete = g.circles.length === C.N_LINES && !!g.johnson && !!g.miquel;
  return {
    valid: true,
    circlesShown: saved.circles,
    explored: saved.explored,
    finished: saved.explored,
    ...summary(C, g, s),
    note:
      "This is an exploration with no win or loss: the page marks a play done as soon as a dot has been dragged, " +
      "which is the saved explored flag, so finished follows it; circlesShown is the Circles box as saved and changes " +
      "only what the page draws. " +
      (complete
        ? NOTE
        : "Part of the picture is undefined here: two lines are too nearly parallel, or a line passes through the origin, so M, Johnson's circle or the curve is null."),
  };
}
