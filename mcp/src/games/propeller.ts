/*
 * run_game_logic actions and saved-position reader for the Asymmetric Propeller.
 *
 * Everything is computed with the game's real core
 * (propeller/propeller-core.js, copied into src/generated/cores/ at build time
 * as cores["propeller"]). A fixed centre O completes the template triangle
 * O P0 L; the core copies that shape twice more about O, giving P1' from P1 and
 * P2' from P2, so three directly similar triangles share O and the three
 * angles they show at O add to pi. The midpoints of L-P1, P1'-P2 and P2'-P0
 * form a fourth similar triangle, and `lambda` (0..1) slides each midpoint
 * from O (0) through the midpoint (0.5) to the parallelogram corner A+B-O (1),
 * scaling the blue triangle without changing its shape. Coordinates are the
 * page's board units: x to the right, y downwards, canvas 500 x 400. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number }
interface PropState {
  width: number;
  height: number;
  randoms: number[];
  points: Pt[];
  L: Pt;
  lambda: number;
  showParallelogram: boolean;
  changed: number;
}
interface Triangle { vertex: Pt; a: Pt; b: Pt }
interface MidEdge { a: Pt; b: Pt }
interface Picture {
  centre: Pt;
  apexes: Pt[];
  triangles: Triangle[];
  midEdges: MidEdge[];
  midpoints: Pt[];
  parallelograms: Pt[];
}

interface PropellerCoreType {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  LAMBDA_MAX: number;
  LAMBDA_DEFAULT: number;
  dist(a: Pt, b: Pt): number;
  signedAngle(a: Pt, b: Pt, c: Pt): number;
  start(options?: {
    width?: number;
    height?: number;
    randoms?: number[];
    lambda?: number;
    showParallelogram?: boolean;
  }): PropState;
  compute(state: PropState): Picture | null;
  pointOf(state: PropState, name: string): Pt | null;
  withPoint(state: PropState, name: string, p: Pt): PropState;
  withLambda(state: PropState, lambda: number): PropState;
  position(state: PropState): { points: Pt[]; L: Pt; lambda: number; showParallelogram: boolean };
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PropellerCoreType => {
  const entry = (cores as unknown as Record<string, { PropellerCore: PropellerCoreType } | undefined>)["propeller"];
  if (!entry?.PropellerCore) {
    throw new Error(
      'the generated cores have no "propeller" entry yet: add ' +
      '"propeller/propeller-core.js": ["PropellerCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PropellerCore;
};

const TRIANGLE_NAMES = ["O P0 L", "O P1 P1'", "O P2 P2'"];
const OPENING_RANDOMS = [0.5, 0.2, 0.8];
const TOL = 1e-6;

const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const deg = (v: number): number => (v * 180) / Math.PI;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const cross = (a: Pt, b: Pt, c: Pt): number => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

const NOTE =
  "Board units: x to the right, y downwards, canvas 500 x 400, centre O at (250, 200). The template is O P0 L; " +
  "the core copies its shape twice about O, giving P1' from P1 and P2' from P2, so three directly similar triangles " +
  "share O and the three different angles they show at O add to pi. The midpoint triangle joins the midpoints of " +
  "L-P1, P1'-P2 and P2'-P0; lambda (0..1) slides each midpoint from O (0) through the midpoint (0.5) to the " +
  "parallelogram corner A+B-O (1), which only scales the blue triangle and never changes its shape.";

function readPoint(v: unknown, label: string): Pt {
  let x: number;
  let y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

const readLambda = (C: PropellerCoreType, args: Json, fallback: number): number => {
  const v = args["lambda"];
  if (v === undefined || v === null) return fallback;
  const n = num(args, "lambda");
  if (n < 0 || n > C.LAMBDA_MAX) {
    throw new Error(`argument "lambda" must be between 0 and ${C.LAMBDA_MAX}, got ${n}`);
  }
  return n;
};

/** The state the page would hold for three given points, L, lambda and the display flag. */
function pictureState(args: Json): PropState {
  const C = core();
  const lambda = readLambda(C, args, C.LAMBDA_DEFAULT);
  const raw = args["points"];
  if (!Array.isArray(raw) || raw.length !== 3) {
    throw new Error(`argument "points" must be 3 points [P0, P1, P2], got ${JSON.stringify(raw)}`);
  }
  const points = raw.map((v, i) => readPoint(v, `points[${i}]`));
  const L = readPoint(args["L"], "L");
  const base = C.start({
    randoms: OPENING_RANDOMS,
    lambda,
    showParallelogram: args["showParallelogram"] === true,
  });
  return { ...base, points, L };
}

/** The shape signature of a triangle's sides: sorted and scaled by the longest. */
function shapeOf(sides: number[]): number[] | null {
  const sorted = sides.slice().sort((a, b) => b - a);
  const longest = sorted[0];
  return longest > 0 ? sorted.map((v) => r6(v / longest)) : null;
}

/** The picture the core computes from a position, rounded for reading. */
function summary(C: PropellerCoreType, state: PropState): Json {
  const pic = C.compute(state);
  if (!pic) {
    return {
      drawable: false,
      lambda: state.lambda,
      note:
        "P0 and L (or L and the centre O) coincide, so one side of the template has no length and the similarity " +
        "is undefined; the applet would draw nothing for this position.",
    };
  }
  const sides = pic.triangles.map((t) => [C.dist(t.vertex, t.a), C.dist(t.a, t.b), C.dist(t.b, t.vertex)]);
  const shapes = sides.map(shapeOf);
  const midSides = [
    C.dist(pic.midpoints[0], pic.midpoints[1]),
    C.dist(pic.midpoints[1], pic.midpoints[2]),
    C.dist(pic.midpoints[2], pic.midpoints[0]),
  ];
  const midShape = shapeOf(midSides);
  const angles = pic.triangles.map((t) => deg(C.signedAngle(t.vertex, t.a, t.b)));
  const angleSum = angles.reduce((a, b) => a + b, 0);
  const signs = pic.triangles.map((t) => Math.sign(cross(t.vertex, t.a, t.b)));
  const midSign = Math.sign(cross(pic.midpoints[0], pic.midpoints[1], pic.midpoints[2]));
  const template = shapes[0];
  const rest = [...shapes.slice(1), midShape];
  const present = rest.filter((s): s is number[] => s !== null);
  const deviations = template
    ? present.map((s) => Math.max(...s.map((v, i) => Math.abs(v - template[i]))))
    : [];
  const longest = Math.max(...sides[0]);
  const sameOrientation = signs.every((s) => s === signs[0]) && midSign === signs[0];
  return {
    drawable: true,
    lambda: state.lambda,
    centre: pt(pic.centre),
    apexes: { P1: pt(pic.apexes[0]), P2: pt(pic.apexes[1]) },
    triangles: pic.triangles.map((t, i) => ({
      name: TRIANGLE_NAMES[i],
      vertices: { vertex: pt(t.vertex), a: pt(t.a), b: pt(t.b) },
      sides: { oToA: r6(sides[i][0]), aToB: r6(sides[i][1]), bToO: r6(sides[i][2]) },
      angleAtODegrees: r6(angles[i]),
      scaleFromTemplate: longest > 0 ? r6(Math.max(...sides[i]) / longest) : null,
      shape: shapes[i],
    })),
    midpointTriangle: {
      points: pic.midpoints.map(pt),
      sides: midSides.map(r6),
      shape: midShape,
    },
    parallelograms: pic.parallelograms.map(pt),
    similarity: {
      directlySimilar:
        template !== null && rest.every((s) => s !== null) &&
        deviations.every((d) => d < TOL) && sameOrientation,
      maxShapeDeviation: deviations.length ? r6(Math.max(...deviations)) : null,
      orientations: [...signs, midSign],
      anglesAtODegrees: angles.map(r6),
      anglesAtOSumDegrees: r6(angleSum),
      anglesAtOSumIsPi: Math.abs(angleSum - 180) < TOL,
    },
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Compute the Asymmetric Propeller drawing for three points P0, P1, P2 and a point L: the three triangles O Pi Pi' sharing the centre O, the triangle through the midpoints of L-P1, P1'-P2 and P2'-P0, and the parallelogram corners on O. `lambda` (0 to 1, default 0.5) slides the blue triangle from O through the midpoint triangle to the parallelogram corners. Returns every side, the angle each triangle shows at O (the three add up to pi) and shape signatures showing all four triangles are similar.",
      args: '{ "points": [[140, 120], [330, 150], [250, 320]], "L": [180, 90], "lambda": 0.5 }',
      run: (args) => {
        const C = core();
        const s = pictureState(args);
        const out = summary(C, s);
        if (out.drawable !== true) throw new Error(String(out.note));
        return { ...out, showParallelogram: s.showParallelogram, note: NOTE };
      },
    },

    drag_point: {
      describe:
        "From the opening picture, drag one handle (P0, P1, P2 or L) to board x, y with the core's own two-pixel clamp, optionally set `lambda`, and return the picture before and after. The similarity check is rerun on both, so a drag that flattens a triangle shows up as directlySimilar false rather than as a silent NaN.",
      args: '{ "point": "P1", "x": 320, "y": 240, "lambda": 0.5 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!C.HANDLES.includes(name)) {
          throw new Error(`argument "point" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start({ randoms: OPENING_RANDOMS });
        const dragged = C.withPoint(before, name, { x, y });
        const after = args["lambda"] === undefined ? dragged : C.withLambda(dragged, readLambda(C, args, dragged.lambda));
        return {
          dragged: name,
          to: { x, y },
          handleNow: pt(C.pointOf(after, name)),
          before: summary(C, before),
          after: summary(C, after),
          note: "withPoint keeps the handle on the 500 x 400 board with a 2-unit margin. " + NOTE,
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Asymmetric Propeller state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Asymmetric Propeller position must be an object");
  const C = core();
  const bad = (why: string): Error => new Error(`saved Asymmetric Propeller position: ${why}`);
  const rawPoints = state.points;
  if (!Array.isArray(rawPoints) || rawPoints.length !== 3) {
    throw bad(`"points" must be 3 points [P0, P1, P2], got ${JSON.stringify(rawPoints)}`);
  }
  const points: Pt[] = rawPoints.map((v, i) => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      throw bad(`"points[${i}]" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    return { x: v.x, y: v.y };
  });
  const rawL = state.L;
  if (!isPlain(rawL) || !finite(rawL.x) || !finite(rawL.y)) {
    throw bad(`"L" must be a point with finite x and y, got ${JSON.stringify(rawL)}`);
  }
  const L: Pt = { x: rawL.x, y: rawL.y };
  const lambda = state.lambda;
  if (!finite(lambda)) throw bad(`"lambda" must be a number, got ${JSON.stringify(lambda)}`);
  if (lambda < 0 || lambda > C.LAMBDA_MAX) {
    throw bad(`"lambda" must be between 0 and ${C.LAMBDA_MAX}, got ${lambda}`);
  }
  const showParallelogram = state.showParallelogram;
  if (typeof showParallelogram !== "boolean") {
    throw bad(`"showParallelogram" must be true or false, got ${JSON.stringify(showParallelogram)}`);
  }
  const base = C.start({ randoms: OPENING_RANDOMS, lambda, showParallelogram });
  const read = summary(C, { ...base, points, L });
  return {
    valid: true,
    points,
    L,
    lambda,
    showParallelogram,
    ...read,
    result: null,
    finished: null,
    note: "An exploration with no win or loss. " + NOTE,
  };
}
