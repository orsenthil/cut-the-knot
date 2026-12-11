/*
 * run_game_logic actions and saved-position reader for Lemoine.
 *
 * Everything is computed with the game's real core
 * (lemoine/lemoine-core.js, copied into src/generated/cores/ at build time as
 * cores["lemoine"]). The board holds a triangle ABC and a free point P.
 *
 * The applet builds one point from the triangle: each corner is reflected in
 * the opposite side, the corner and its reflection are joined, and that line
 * meets the side at the foot of the altitude; two altitudes meet at the
 * orthocenter. The applet's class is called Lemoine, but the point it
 * actually builds is the orthocenter, not the Lemoine (symmedian) point, and
 * this module says so. Clicking starts two walks that drop perpendiculars
 * onto the side lines in a fixed order (red: BC, CA, AB; blue: BC, AB, CA),
 * one step at a time; three projections in a row have rank one, so each walk
 * settles into a three-point cycle, one point per side. Board coordinates are
 * the page's: x to the right, y downwards, on a 480 by 360 board.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Show { red: boolean; blue: boolean; pointCircle: boolean; reflection: boolean; }
interface Walks { neg: Pt[]; pos: Pt[]; }
interface State { ABC: Pt[]; point: Pt; walks: Walks | null; which: number; show: Show; }
interface Circle { center: Pt; radius: number; }

type MoveAction =
  | { type: "vertex"; index: number; point: Pt }
  | { type: "point"; point: Pt }
  | { type: "start"; point?: Pt }
  | { type: "step" }
  | { type: "toggle"; name: keyof Show; on: boolean }
  | { type: "reset"; options?: { width?: number; height?: number } };

interface LemoineCoreType {
  SIDES: number[][];
  start(options?: { width?: number; height?: number }): State;
  move(state: State, action: MoveAction): State;
  step(state: State): State;
  center(abc: Pt[]): Pt;
  reflectedTriangle(abc: Pt[], p: Pt): Pt[];
  walkCircle(state: State): Circle | null;
  settled(state: State): boolean;
  nearestPoint(p: Pt, a: Pt, b: Pt): Pt;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  reflectInLine(p: Pt, a: Pt, b: Pt): Pt;
  angleBisectorFoot(p: Pt, q: Pt, r: Pt): Pt;
  circumcenter(p0: Pt, p1: Pt, p2: Pt): Pt;
  rotate(center: Pt, p: Pt, angle: number, orient: number): Pt;
  orientation(p: Pt, q: Pt, r: Pt): number;
  angleAt(p: Pt, q: Pt, r: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  trim(points: Pt[], which: number): Pt[];
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): LemoineCoreType => {
  const entry = (cores as unknown as Record<string, { LemoineCore: LemoineCoreType } | undefined>)["lemoine"];
  if (!entry?.LemoineCore) {
    throw new Error(
      'the generated cores have no "lemoine" entry yet: add ' +
      '"lemoine/lemoine-core.js": ["LemoineCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.LemoineCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const pt = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const dot = (u: Pt, v: Pt): number => u.x * v.x + u.y * v.y;
const norm = (u: Pt): number => Math.hypot(u.x, u.y);

function pair(x: unknown, y: unknown, what: string): Pt {
  if (typeof x !== "number" || typeof y !== "number" || !Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${what} must have finite numeric x and y, got ${JSON.stringify([x, y])}`);
  }
  return { x, y };
}

function pointArg(args: Json, key: string): Pt {
  const v = args[key];
  if (Array.isArray(v) && v.length === 2) return pair(v[0], v[1], `"${key}"`);
  if (isPlain(v)) return pair(v.x, v.y, `"${key}"`);
  throw new Error(`argument "${key}" must be a point [x, y], got ${JSON.stringify(v)}`);
}

function triangleArg(args: Json, key = "ABC"): Pt[] {
  const v = args[key];
  if (!Array.isArray(v) || v.length !== 3) {
    throw new Error(`argument "${key}" must be three points [x, y], got ${JSON.stringify(v)}`);
  }
  return v.map((p, i) => {
    if (Array.isArray(p) && p.length === 2) return pair(p[0], p[1], `${key}[${i}]`);
    if (isPlain(p)) return pair(p.x, p.y, `${key}[${i}]`);
    throw new Error(`${key}[${i}] must be a point [x, y], got ${JSON.stringify(p)}`);
  });
}

/*
 * The core's constructed point, the three altitude feet, the circumcenter,
 * and checks that the point really is the orthocenter: H - A is perpendicular
 * to BC (and the same at B and C), and H = A + B + C - 2O.
 */
function triangleOut(K: LemoineCoreType, abc: Pt[]) {
  const [A, B, C] = abc;
  const H = K.center(abc);
  const hasH = Number.isFinite(H.x) && Number.isFinite(H.y);
  const feet = [K.nearestPoint(A, B, C), K.nearestPoint(B, C, A), K.nearestPoint(C, A, B)];
  const hasFeet = feet.every((f) => Number.isFinite(f.x) && Number.isFinite(f.y));
  const O = K.circumcenter(A, B, C);
  const hasO = Number.isFinite(O.x) && Number.isFinite(O.y);
  const perpendicular = (vertex: Pt, p: Pt, q: Pt): boolean => {
    const u = { x: H.x - vertex.x, y: H.y - vertex.y };
    const v = { x: q.x - p.x, y: q.y - p.y };
    const scale = norm(u) * norm(v);
    return scale > 0 && Math.abs(dot(u, v)) / scale < 1e-6;
  };
  const isOrthocenter = hasH && perpendicular(A, B, C) && perpendicular(B, C, A) && perpendicular(C, A, B);
  const hEqualsAplusBplusCminus2O =
    hasH && hasO && K.dist(H, { x: A.x + B.x + C.x - 2 * O.x, y: A.y + B.y + C.y - 2 * O.y }) < 1e-6;
  return {
    triangle: { A: pt(A), B: pt(B), C: pt(C) },
    sideLengths: { AB: r3(K.dist(A, B)), BC: r3(K.dist(B, C)), CA: r3(K.dist(C, A)) },
    orthocenter: hasH ? pt(H) : null,
    altitudeFeet: hasFeet ? { fromA: pt(feet[0]), fromB: pt(feet[1]), fromC: pt(feet[2]) } : null,
    isOrthocenter,
    hEqualsAplusBplusCminus2O,
    circumcenter: hasO ? pt(O) : null,
  };
}

const RED_ORDER = ["BC", "CA", "AB"];
const BLUE_ORDER = ["BC", "AB", "CA"];

/* One walk: its points, the last three (the cycle once settled) and the side each landed on. */
function walkOut(K: LemoineCoreType, points: Pt[], order: string[]) {
  const steps = points.length - 1;
  const last = points[points.length - 1];
  const back = points.length >= 4 ? K.dist(last, points[points.length - 4]) : null;
  const lastThree = points.slice(-3);
  return {
    order: order.join(", "),
    steps,
    latest: pt(last),
    cycle: steps >= 3
      ? [0, 1, 2].map((j) => ({ on: order[(steps + j) % 3], point: pt(lastThree[j]) }))
      : null,
    distanceFromThreeStepsBack: back === null ? null : r3(back),
    closesAfterThree: back !== null && back < 0.25,
    points: points.map(pt),
  };
}

const NAMING_NOTE =
  "The applet's class is called Lemoine, but the construction (reflect each corner in the opposite side, join, meet the side) builds the orthocenter, not the Lemoine (symmedian) point.";

export function actions(): GameActions {
  return {
    orthocenter: {
      describe:
        "Construct the point the applet builds from triangle `ABC`: reflect each corner in the opposite side, join it to the corner and meet the side. Returns the point, the three altitude feet, the circumcenter, and checks that the point is the orthocenter (AH is perpendicular to BC, and H = A+B+C-2O).",
      args: '{ "ABC": [[100, 80], [400, 120], [200, 300]] }',
      run: (args) => {
        const K = core();
        const abc = triangleArg(args);
        const out = triangleOut(K, abc);
        return {
          ...out,
          note: out.orthocenter
            ? `${NAMING_NOTE} Board coordinates: x to the right, y downwards.`
            : `${NAMING_NOTE} Here the triangle is too small or flat for the applet's Intersect, which treats nearly parallel lines as parallel, so the point is undefined; spread the corners.`,
        };
      },
    },

    walk: {
      describe:
        "Start the applet's two walks at point `P` on triangle `ABC` and take `steps` projections. Each step drops a perpendicular from the last point onto one side line: red visits BC, CA, AB and blue visits BC, AB, CA, in turn. Returns each walk's points, its last three points with the side each landed on, and the circle through the last three blue points; after three steps each walk repeats its cycle.",
      args: '{ "ABC": [[180, 76], [360, 180], [180, 284]], "point": [284, 220], "steps": 12 }',
      run: (args) => {
        const K = core();
        const abc = triangleArg(args);
        const start = pointArg(args, "point");
        const steps = num(args, "steps", 6);
        if (!Number.isInteger(steps) || steps < 0 || steps > 300) {
          throw new Error(`argument "steps" must be a whole number from 0 to 300, got ${JSON.stringify(args.steps)}`);
        }
        let s = K.start({ width: 480, height: 360 });
        abc.forEach((p, i) => { s = K.move(s, { type: "vertex", index: i, point: p }); });
        s = K.move(s, { type: "start", point: start });
        for (let i = 0; i < steps; i++) s = K.move(s, { type: "step" });
        const walks = s.walks;
        if (!walks) throw new Error("the core dropped the walks: this should not happen after a start");
        const circle = K.walkCircle(s);
        return {
          triangle: { A: pt(abc[0]), B: pt(abc[1]), C: pt(abc[2]) },
          start: pt(start),
          steps,
          red: walkOut(K, walks.neg, RED_ORDER),
          blue: walkOut(K, walks.pos, BLUE_ORDER),
          walkCircle: circle ? { center: pt(circle.center), radius: r3(circle.radius) } : null,
          settled: K.settled(s),
          note:
            "Red projects onto BC, CA, AB and blue onto BC, AB, CA, one side per step. `cycle` is the last three points with the side each landed on; once settled they repeat every three steps. The core keeps only the last points of a long walk (ClearVector), and `points` are board coordinates rounded to 0.001.",
        };
      },
    },
  };
}

const MAX = 1e6;

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || typeof v.x !== "number" || typeof v.y !== "number" ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y) ||
      Math.abs(v.x) > MAX || Math.abs(v.y) > MAX) {
    throw new Error(`saved Lemoine position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

/** Rebuild the state the page saved, refusing anything the core could not have made. */
function savedState(K: LemoineCoreType, state: Json): State {
  const bad = (why: string): never => {
    throw new Error(`saved Lemoine position: ${why}`);
  };
  const rawABC = state.ABC;
  if (!Array.isArray(rawABC) || rawABC.length !== 3) {
    bad(`"ABC" must hold exactly the three corners, got ${JSON.stringify(rawABC)}`);
  }
  const ABC = (rawABC as unknown[]).map((p, i) => savedPt(p, `ABC[${i}]`));
  const point = savedPt(state.point, '"point"');
  const which = state.which;
  if (!Number.isInteger(which) || (which as number) < 0 || (which as number) > 2) {
    bad(`"which" must be 0, 1 or 2, got ${JSON.stringify(which)}`);
  }
  const rawShow = state.show;
  if (!isPlain(rawShow)) {
    bad(`"show" must be an object with red, blue, pointCircle and reflection, got ${JSON.stringify(rawShow)}`);
  }
  const keys = ["red", "blue", "pointCircle", "reflection"] as const;
  const show = {} as Show;
  for (const key of keys) {
    const v = (rawShow as Json)[key];
    if (typeof v !== "boolean") bad(`"show.${key}" must be true or false, got ${JSON.stringify(v)}`);
    show[key] = v as boolean;
  }
  const rawWalks = state.walks;
  let walks: Walks | null = null;
  if (rawWalks !== null) {
    if (!isPlain(rawWalks)) {
      bad(`"walks" must be null or an object with neg and pos, got ${JSON.stringify(rawWalks)}`);
    }
    const rawNeg = (rawWalks as Json).neg;
    const rawPos = (rawWalks as Json).pos;
    if (!Array.isArray(rawNeg) || !Array.isArray(rawPos)) {
      bad(`"walks.neg" and "walks.pos" must be arrays of points, got ${JSON.stringify({ neg: rawNeg, pos: rawPos })}`);
    }
    const neg = (rawNeg as unknown[]).map((p, i) => savedPt(p, `walks.neg[${i}]`));
    const pos = (rawPos as unknown[]).map((p, i) => savedPt(p, `walks.pos[${i}]`));
    if (neg.length !== pos.length || neg.length < 1) {
      bad(`"walks.neg" and "walks.pos" must be the same non-zero length, got ${neg.length} and ${pos.length}`);
    }
    if (K.dist(neg[0], point) > 1e-9 || K.dist(pos[0], point) > 1e-9) {
      bad('"walks" must start at the saved point P');
    }
    walks = { neg, pos };
  }
  return { ABC, point, walks, which: which as number, show };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Lemoine state version ${stateVersion}`);
  if (!isPlain(state)) {
    throw new Error("saved Lemoine position must be an object with ABC, point, walks, which and show");
  }
  const K = core();
  const s = savedState(K, state);
  const out = triangleOut(K, s.ABC);
  const settled = K.settled(s);
  const circle = K.walkCircle(s);
  return {
    valid: true,
    ...out,
    start: pt(s.point),
    walks: s.walks
      ? { red: walkOut(K, s.walks.neg, RED_ORDER), blue: walkOut(K, s.walks.pos, BLUE_ORDER) }
      : null,
    walkCircle: circle ? { center: pt(circle.center), radius: r3(circle.radius) } : null,
    settled,
    finished: settled,
    note:
      `${NAMING_NOTE} This is a demo with nothing to win or lose; the page marks it done once both walks have settled into their three-point cycles.` +
      (out.orthocenter ? "" : " The triangle is too small or flat here, so the point is undefined; spread the corners."),
  };
}
