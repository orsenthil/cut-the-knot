/*
 * run_game_logic actions and saved-position reader for Yiu's Theorem.
 *
 * Everything is computed with the game's real core (yiu/yiu-core.js, copied
 * into src/generated/cores/ at build time as cores["yiu"]). Drag the corners
 * A, B, C of a triangle:
 *
 *   I     the incenter of ABC
 *   I_A   the incenter of IBC        (and I_B, I_C by cycling)
 *   O_A   the circumcenter of IBC   (and O_B, O_C by cycling)
 *   O     the circumcenter of ABC, R its circumradius
 *
 * The applet draws the three lines I_A O_A, I_B O_B, I_C O_C and prints two
 * numbers: Dist = | |O O_A| - R | + | |O O_B| - R | + | |O O_C| - R |, which is
 * always 0 because the incenter-excenter lemma puts O_A, O_B, O_C on the
 * circumcircle of ABC, and Area, Heron's formula on the triangle formed by the
 * three pairwise intersections of those lines. The honest finding: Area is 0
 * exactly when the three lines are concurrent, which mirror symmetry gives for
 * an isosceles ABC but which is false in general - a scalene triangle leaves a
 * small but real triangle in the middle. See _shared.ts for the module shape.
 *
 * Coordinates are board units from the illustration's 400 x 300 viewBox, with
 * x to the right and y down.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface YiuOptions { calculations: boolean; }
interface YiuPosition { A: Pt; B: Pt; C: Pt; options: YiuOptions; }
interface FullPicture {
  valid: true;
  A: Pt; B: Pt; C: Pt;
  I: Pt; IA: Pt; IB: Pt; IC: Pt;
  OA: Pt; OB: Pt; OC: Pt; O: Pt;
  R: number;
  P1: Pt; P2: Pt; P3: Pt;
  dist: number; area: number; spread: number; onCircle: number;
}
type Picture = { valid: false } | FullPicture;

interface YiuCoreType {
  VIEW: { width: number; height: number };
  START: { A: Pt; B: Pt; C: Pt };
  start(options?: Partial<YiuOptions>): YiuPosition;
  moveVertex(state: YiuPosition, name: string, point: Pt): YiuPosition;
  setOption(state: YiuPosition, name: string, on: boolean): YiuPosition;
  compute(state: { A: Pt; B: Pt; C: Pt }): Picture;
  result(): null;
  dist(p: Pt, q: Pt): number;
  incenter(A: Pt, B: Pt, C: Pt): Pt | null;
  circumcenter(A: Pt, B: Pt, C: Pt): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  getDist(p: Pt, q: Pt, r: number): number;
  heronArea(p: Pt, q: Pt, r: Pt): number;
  clampToBoard(p: Pt): Pt;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): YiuCoreType => {
  const entry = (cores as unknown as Record<string, { YiuCore: YiuCoreType } | undefined>)["yiu"];
  if (!entry?.YiuCore) {
    throw new Error(
      'the generated cores have no "yiu" entry yet: add ' +
      '"yiu/yiu-core.js": ["YiuCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.YiuCore;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
/** Rounding residuals keep their size instead of rounding to zero. */
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(2)) : NaN);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): { x: number; y: number } => ({ x: r3(p.x), y: r3(p.y) });

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. I is the incenter of ABC; I_A, I_B, I_C are the incenters " +
  "of IBC, ICA, IAB and O_A, O_B, O_C their circumcentres; O and R are the circumcentre and circumradius of ABC. " +
  "P1, P2, P3 are the pairwise intersections of the lines: P1 = I_A O_A with I_B O_B, P2 = I_B O_B with I_C O_C, " +
  "P3 = I_C O_C with I_A O_A. Dist is |OO_A - R| + |OO_B - R| + |OO_C - R|, always 0 up to rounding (the incenter-excenter " +
  "lemma puts O_A, O_B, O_C on the circumcircle of ABC). Area is Heron's formula on P1P2P3: it is 0 exactly when the three " +
  "lines are concurrent. They do meet for an isosceles ABC by mirror symmetry, but for a scalene one the little triangle has " +
  "a real positive area, so they do NOT always meet. linesMeet means area below 1e-9, i.e. zero up to floating-point rounding.";

/** A corner may arrive as the page saves it ({x,y}) or as a short [x,y] pair. */
function readPoint(args: Json, key: string, fallback: Pt): Pt {
  const raw = args[key];
  if (raw === undefined || raw === null) return { ...fallback };
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`argument "${key}" must be [x, y] or {"x": ..., "y": ...}`);
    const x = Number(raw[0]);
    const y = Number(raw[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`argument "${key}" must hold two finite numbers`);
    return { x, y };
  }
  if (typeof raw !== "object") throw new Error(`argument "${key}" must be [x, y] or {"x": ..., "y": ...}`);
  return { x: num(raw as Json, "x"), y: num(raw as Json, "y") };
}

/** Omit a corner to use the illustration's opening triangle. */
function triangle(K: YiuCoreType, args: Json): { A: Pt; B: Pt; C: Pt } {
  const seed = K.START;
  return {
    A: readPoint(args, "A", seed.A),
    B: readPoint(args, "B", seed.B),
    C: readPoint(args, "C", seed.C),
  };
}

/** The core's picture, or a clear refusal for a flat triangle or parallel lines. */
function picture(K: YiuCoreType, abc: { A: Pt; B: Pt; C: Pt }): FullPicture {
  const g = K.compute(abc);
  if (!g.valid) {
    throw new Error(
      "A, B and C must form a drawable triangle on the page's 400 x 300 board: three distinct, non-collinear corners " +
      "(and no two of the lines I_A O_A, I_B O_B, I_C O_C parallel)",
    );
  }
  return g;
}

/** The three sides and whether two are equal (mirror symmetry). */
function sideFlags(K: YiuCoreType, g: FullPicture) {
  const a = K.dist(g.B, g.C), b = K.dist(g.C, g.A), c = K.dist(g.A, g.B);
  const equal = (u: number, v: number): boolean => Math.abs(u - v) < 1e-6;
  return {
    sides: { a: r3(a), b: r3(b), c: r3(c) },
    isosceles: equal(a, b) || equal(b, c) || equal(c, a),
  };
}

/** The picture the core computes from a triangle, rounded for reading. */
function reading(K: YiuCoreType, g: FullPicture): Json {
  return {
    incenter: pt(g.I),
    incenters: { IA: pt(g.IA), IB: pt(g.IB), IC: pt(g.IC) },
    circumcenters: { OA: pt(g.OA), OB: pt(g.OB), OC: pt(g.OC) },
    circumcenter: pt(g.O),
    circumradius: r3(g.R),
    ...sideFlags(K, g),
    intersections: { P1: pt(g.P1), P2: pt(g.P2), P3: pt(g.P3) },
    dist: sig(g.dist),
    distIsZero: g.dist < 1e-9,
    maxGapFromCircumcircle: sig(g.onCircle),
    subCircumradii: {
      ofIBC: r3(K.dist(g.OA, g.I)),
      ofICA: r3(K.dist(g.OB, g.I)),
      ofIAB: r3(K.dist(g.OC, g.I)),
    },
    area: r6(g.area),
    spread: r6(g.spread),
    linesMeet: g.area < 1e-9,
  };
}

const TRIANGLE_ARGS = '{ "A": { "x": 44, "y": 150 }, "B": { "x": 280, "y": 230 }, "C": { "x": 200, "y": 70 } }';

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "For a triangle with corners A, B, C (each {x, y} or [x, y] in board units on the page's 400 x 300 canvas, y down), " +
        "report the whole Yiu construction: the incenter I of ABC; the incenters I_A, I_B, I_C and circumcentres O_A, O_B, O_C " +
        "of IBC, ICA, IAB; the circumcentre O and circumradius R of ABC; the three pairwise intersections P1, P2, P3 of the " +
        "lines I_A O_A, I_B O_B, I_C O_C; the applet's Dist = |OO_A - R| + |OO_B - R| + |OO_C - R| (always 0 up to rounding) " +
        "and Area, Heron's formula on P1P2P3. Omit a corner to use the opening triangle. Refuses a flat triangle.",
      args: TRIANGLE_ARGS,
      run: (args) => {
        const K = core();
        const abc = triangle(K, args);
        const g = picture(K, abc);
        return {
          triangle: { A: pt(abc.A), B: pt(abc.B), C: pt(abc.C) },
          ...reading(K, g),
          note: NOTE,
        };
      },
    },

    little_triangle_area: {
      describe:
        "The area of the small triangle formed by the three lines I_A O_A, I_B O_B, I_C O_C for a triangle A, B, C " +
        "({x, y} or [x, y] in board units): returns the three pairwise intersections, the largest distance between them " +
        "(spread), the Heron area, whether the lines meet (area below 1e-9, i.e. zero up to rounding), and whether ABC is " +
        "isosceles. The area is 0 for an isosceles ABC by mirror symmetry but positive for a scalene one, so the three lines " +
        "do not always meet in one point.",
      args: TRIANGLE_ARGS,
      run: (args) => {
        const K = core();
        const abc = triangle(K, args);
        const g = picture(K, abc);
        const flags = sideFlags(K, g);
        return {
          triangle: { A: pt(abc.A), B: pt(abc.B), C: pt(abc.C) },
          lines: ["I_A O_A", "I_B O_B", "I_C O_C"],
          intersections: { P1: pt(g.P1), P2: pt(g.P2), P3: pt(g.P3) },
          ...flags,
          area: r6(g.area),
          spread: r6(g.spread),
          linesMeet: g.area < 1e-9,
          note:
            "Heron's formula on the three pairwise intersections: area 0 exactly means the lines are concurrent. " +
            "Symmetry forces that for an isosceles ABC; a scalene triangle shows a positive area instead. " +
            "Board units, canvas 400 x 300, y downwards.",
        };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Yiu's Theorem state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Yiu's Theorem position must be an object with A, B, C and options");
  const K = core();
  const bad = (why: string): never => {
    throw new Error(`saved Yiu's Theorem position: ${why}`);
  };
  const savedPt = (v: unknown, what: string): Pt => {
    if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
      bad(`${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
    }
    const p = v as Json;
    return { x: p.x as number, y: p.y as number };
  };
  const A = savedPt(state.A, '"A"');
  const B = savedPt(state.B, '"B"');
  const C = savedPt(state.C, '"C"');

  const options = state.options;
  if (!isPlain(options)) bad(`"options" must be an object, got ${JSON.stringify(options)}`);
  const defaults = K.start().options;
  for (const key of Object.keys(defaults)) {
    if (typeof (options as Json)[key] !== "boolean") {
      bad(`"options.${key}" must be true or false, got ${JSON.stringify((options as Json)[key])}`);
    }
  }
  for (const key of Object.keys(options as Json)) {
    if (!(key in defaults)) bad(`"options.${key}" is not an option of the page (${Object.keys(defaults).join(", ")})`);
  }

  const saved = {
    stateVersion,
    A: pt(A), B: pt(B), C: pt(C),
    options: { calculations: (options as Json).calculations },
    result: null,
    finished: null,
  };
  const g = K.compute({ A, B, C });
  if (!g.valid) {
    return {
      ...saved,
      drawable: false,
      note: "The saved corners are collinear or too close together, so the applet has no picture to measure. An illustration has no win or loss.",
    };
  }
  return {
    ...saved,
    drawable: true,
    ...reading(K, g),
    note:
      "Track.state saved the three draggable corners and the display option; the core rebuilds the whole construction " +
      "from them. An illustration has no win or loss. " + NOTE,
  };
}
