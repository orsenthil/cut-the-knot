/*
 * run_game_logic actions and saved-position reader for Morley Conc.
 *
 * Everything is computed with the game's real core
 * (morley-conc/morley-conc-core.js, copied into src/generated/cores/ at build
 * time as cores["morley-conc"]). A triangle ABC has its corners dragged; each
 * vertex angle is cut into a fraction den/num (1/3 gives the trisectors), and
 * neighbouring cut lines meet in two Morley triangles PQR and P'Q'R'. From
 * those and from bisectors, perpendiculars, incentres, circumcentres and
 * orthocentres the applet builds 27 triangles (NAMES); two of them are chosen
 * and their matching corners joined. The joining lines are perspective when
 * their three pairwise crossings coincide: the core measures a scale-free
 * concurrency gap and calls them meeting under MEET = 1e-9. The area is
 * Heron's area of the little triangle the three lines cut out.
 * Coordinates are the page's board units: x to the right, y downwards,
 * canvas 400 x 250. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface MorleyConcState {
  V: Pt[];
  num: number;
  den: number;
  which1: number;
  which2: number;
  second: boolean;
  extend: boolean;
  details: boolean;
  area: boolean;
}

interface MorleyConcCoreType {
  W: number;
  H: number;
  NAMES: string[];
  MEET: number;
  NUM_MIN: number;
  NUM_MAX: number;
  DEN_MIN: number;
  DEN_MAX: number;
  start(): MorleyConcState;
  move(s: MorleyConcState, m: Json): MorleyConcState;
  result(): null;
  clone(s: MorleyConcState): MorleyConcState;
  angle(a: Pt, b: Pt, c: Pt): number;
  orientation(a: Pt, b: Pt, c: Pt): number;
  rotate(a: Pt, b: Pt, t: number, sign: number): Pt;
  intersect(p1: Pt, p2: Pt, p3: Pt, p4: Pt): Pt;
  incenter(a: Pt, b: Pt, c: Pt): Pt;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt;
  bisectorFoot(a: Pt, b: Pt, c: Pt): Pt;
  altitudeFoot(a: Pt, b: Pt, c: Pt): Pt;
  orthocenter(a: Pt, b: Pt, c: Pt): Pt;
  formIntersects(V: Pt[], num: number, den: number): Pt[][];
  morleys(s: MorleyConcState): Pt[][];
  morley1(V: Pt[], num: number, den: number, sign: number): Pt[];
  triangle(s: MorleyConcState, index: number): Pt[];
  rays(s: MorleyConcState, k: number): Pt[][];
  sides(t: Pt[]): Pt[][];
  angles(t: Pt[]): number[];
  connectors(t1: Pt[], t2: Pt[]): Pt[][];
  crossings(t1: Pt[], t2: Pt[]): Pt[];
  area(t1: Pt[], t2: Pt[]): number;
  concurrencyGap(t1: Pt[], t2: Pt[]): number;
  isPerspective(t1: Pt[], t2: Pt[]): boolean;
  isEquilateral(t: Pt[], tol?: number): boolean;
  describe(s: MorleyConcState): string;
  dist(p: Pt, q: Pt): number;
  stepNumber(value: number, right: boolean, min: number, max: number): number;
  hitRight(x: number, borderX: number, borderWidth: number): boolean;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): MorleyConcCoreType => {
  const entry = (cores as unknown as Record<string, { MorleyConcCore: MorleyConcCoreType } | undefined>)["morley-conc"];
  if (!entry?.MorleyConcCore) {
    throw new Error(
      'the generated cores have no "morley-conc" entry yet: add ' +
      '"morley-conc/morley-conc-core.js": ["MorleyConcCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.MorleyConcCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
/** Four significant digits, so a near-zero concurrency gap keeps its size. */
const sig = (v: number): number => (v === 0 ? 0 : Number(v.toPrecision(4)));
const fin = (v: number): number | null => (Number.isFinite(v) ? r3(v) : null);
const deg = (rad: number): number => r3((rad * 180) / Math.PI);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt | null => (Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250. The fraction is den/num of each vertex angle " +
  "(1/3 at the trisectors, 1/2 at the bisectors). The joining lines count as meeting when the core's scale-free " +
  "concurrency gap is under MEET = 1e-9; the area is Heron's area of the little triangle they cut out, zero exactly " +
  "when they meet. A tiny area with linesMeet false is the applet's 'looks concurrent' case: the little triangle is " +
  "small but its gap is still above the limit.";

/** One triangle as the page draws it, with rounded board coordinates. */
function triangleReport(C: MorleyConcCoreType, t: Pt[], name: string): Json {
  return {
    name,
    vertices: t.map((p) => pt(p)),
    sides: C.sides(t).map(([p, q]) => fin(C.dist(p, q))),
    equilateral: C.isEquilateral(t),
  };
}

/** The picture the core computes for the two chosen triangles, rounded for reading. */
function picture(C: MorleyConcCoreType, s: MorleyConcState): Json {
  const t1 = C.triangle(s, s.which1);
  const t2 = C.triangle(s, s.which2);
  const a = C.area(t1, t2);
  const gap = C.concurrencyGap(t1, t2);
  return {
    which1: C.NAMES[s.which1],
    which2: C.NAMES[s.which2],
    fraction: `${s.den}/${s.num}`,
    vertices: { A: pt(s.V[0]), B: pt(s.V[1]), C: pt(s.V[2]) },
    vertexAnglesDegrees: C.angles(s.V).map(deg),
    triangle1: triangleReport(C, t1, C.NAMES[s.which1]),
    triangle2: triangleReport(C, t2, C.NAMES[s.which2]),
    connectors: C.connectors(t1, t2).map(([p, q]) => [pt(p), pt(q)]),
    crossings: C.crossings(t1, t2).map((p) => pt(p)),
    area: Number.isFinite(a) ? r3(a) : null,
    concurrencyGap: Number.isFinite(gap) ? sig(gap) : null,
    meetLimit: C.MEET,
    linesMeet: C.isPerspective(t1, t2),
    status: C.describe(s),
  };
}

/** The two Morley triangles and the other cut triangles, with the angles they split. */
function morleyPicture(C: MorleyConcCoreType, s: MorleyConcState): Json {
  const M = C.morleys(s);
  const angles = C.angles(s.V);
  return {
    fraction: `${s.den}/${s.num}`,
    vertexAnglesDegrees: angles.map(deg),
    anglePartDegrees: angles.map((a) => deg((a * s.den) / s.num)),
    morleyTriangles: [triangleReport(C, M[0], "PQR"), triangleReport(C, M[1], "P'Q'R'")],
    otherCutTriangles: [triangleReport(C, C.triangle(s, 3), "UVW"), triangleReport(C, C.triangle(s, 4), "U'V'W'")].map(
      (t) => ({ name: t.name, equilateral: t.equilateral }),
    ),
  };
}

const CORNERS = ["A", "B", "C"];
const VERSION_ERROR = "unsupported Morley Conc state version ";

/** A whole-number argument in a range, or the fallback when it is absent. */
function whole(args: Json, key: string, lo: number, hi: number, fallback: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < lo || v > hi) {
    throw new Error(`argument "${key}" must be a whole number from ${lo} to ${hi}, got ${v}`);
  }
  return v;
}

/** An [x, y] argument, or null when it is absent. */
function pointArg(args: Json, key: string): Pt | null {
  const v = args[key];
  if (v === undefined || v === null) return null;
  if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
    throw new Error(`argument "${key}" must be an [x, y] pair of finite numbers, got ${JSON.stringify(v)}`);
  }
  return { x: v[0] as number, y: v[1] as number };
}

/** The opening triangle with any given corners dragged (clamped as the page does) and fraction and pair set. */
function stateFrom(C: MorleyConcCoreType, args: Json): MorleyConcState {
  let s = C.start();
  CORNERS.forEach((key, i) => {
    const p = pointArg(args, key);
    if (p) s = C.move(s, { type: "drag", i, x: p.x, y: p.y });
  });
  return {
    ...s,
    num: whole(args, "num", C.NUM_MIN, C.NUM_MAX, s.num),
    den: whole(args, "den", C.DEN_MIN, C.DEN_MAX, s.den),
    which1: whole(args, "which1", 0, C.NAMES.length - 1, s.which1),
    which2: whole(args, "which2", 0, C.NAMES.length - 1, s.which2),
  };
}

export function actions(): GameActions {
  return {
    perspective: {
      describe:
        "Describe the Morley Conc picture for triangle A, B, C (three [x, y] board points, clamped like the page's drags; omit for the opening triangle), the fraction den/num of each vertex angle (default 1/3) and two of the 27 triangles by index `which1`, `which2` (default ABC and PQR). Returns both triangles' vertices, sides and equilateral test, the three joining lines, their pairwise crossings, the scale-free concurrency gap against the 1e-9 limit, whether they meet, and the area of the little triangle they cut out.",
      args: '{ "A": [163.5, 53.12], "B": [283, 125], "C": [158.5, 196.88], "which1": 6, "which2": 8 }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args);
        return { ...picture(C, s), note: NOTE };
      },
    },

    morley: {
      describe:
        "Build Morley's two triangles from triangle A, B, C and the fraction den/num of each vertex angle (default 1/3, the trisectors). Returns each vertex angle of ABC in degrees and the part the fraction takes, the vertices, sides and equilateral test of PQR and P'Q'R', and whether the other two cut triangles UVW and U'V'W' are equilateral (they are not in general).",
      args: '{ "A": [163.5, 53.12], "B": [283, 125], "C": [158.5, 196.88], "den": 2, "num": 5 }',
      run: (args) => {
        const C = core();
        return { ...morleyPicture(C, stateFrom(C, args)), note: NOTE };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(VERSION_ERROR + stateVersion);
  if (!isPlain(state)) throw new Error("saved Morley Conc position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Morley Conc position: ${why}`);
  };
  const readPoint = (key: string): Pt => {
    const v = state[key];
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) bad(`"${key}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const V = CORNERS.map(readPoint);
  const which1 = state.which1, which2 = state.which2;
  for (const [key, v] of [["which1", which1], ["which2", which2]] as const) {
    if (typeof v !== "number" || !Number.isInteger(v) || v < 0 || v >= C.NAMES.length) {
      bad(`"${key}" must be a whole number from 0 to ${C.NAMES.length - 1}, got ${JSON.stringify(v)}`);
    }
  }
  const n = state.num, d = state.den;
  if (typeof n !== "number" || !Number.isInteger(n) || n < C.NUM_MIN || n > C.NUM_MAX) {
    bad(`"num" must be a whole number from ${C.NUM_MIN} to ${C.NUM_MAX}, got ${JSON.stringify(n)}`);
  }
  if (typeof d !== "number" || !Number.isInteger(d) || d < C.DEN_MIN || d > C.DEN_MAX) {
    bad(`"den" must be a whole number from ${C.DEN_MIN} to ${C.DEN_MAX}, got ${JSON.stringify(d)}`);
  }
  const flags: Record<string, boolean> = {};
  for (const key of ["second", "extend", "details", "area"]) {
    const v = state[key];
    if (typeof v !== "boolean") bad(`"${key}" must be true or false, got ${JSON.stringify(v)}`);
    flags[key] = v as boolean;
  }
  const s: MorleyConcState = {
    V,
    num: n as number,
    den: d as number,
    which1: which1 as number,
    which2: which2 as number,
    second: flags["second"],
    extend: flags["extend"],
    details: flags["details"],
    area: flags["area"],
  };
  return {
    valid: true,
    ...picture(C, s),
    options: flags,
    result: C.result(),
    finished: null,
    note:
      "An exploration with no win or loss: the page marks it done once a corner has been dragged, but that is not " +
      "saved, so finished is null and result is always null. The saved flags say which extras the page was showing. " +
      NOTE,
  };
}
