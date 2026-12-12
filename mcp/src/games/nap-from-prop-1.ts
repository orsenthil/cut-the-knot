/*
 * run_game_logic actions and saved-position reader for Napoleon from a
 * Reflected Triangle.
 *
 * Everything is computed with the game's real core
 * (nap-from-prop-1/nap-from-prop-1-core.js, copied into src/generated/cores/
 * at build time as cores["nap-from-prop-1"]). Three corners P0 P1 P2 and a
 * fixed point O (the middle of the 400 x 250 board, y downwards). Reflect each
 * corner through O, turn each reflection 60 degrees about O, and join the
 * midpoints of M0-B1, M1-B2, M2-B0: that blue triangle is always equilateral,
 * a copy of the Napoleon triangle of P0 P1 P2 shrunk to sqrt(3)/2 and turned
 * about O by 150 degrees. With "Fix center" the corners keep centroid O.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface Options { fixCenter: boolean; napoleon: boolean; reflected: boolean; rotated: boolean; joints: boolean; }
interface NapState { points: Pt[]; options: Options; explored: boolean; }
interface Geometry {
  O: Pt; P: Pt[]; M: Pt[]; B: Pt[]; joints: Pt[]; apexes: Pt[]; centres: Pt[]; centroid: Pt;
}

interface NapCoreType {
  VIEW: { x: number; y: number; width: number; height: number };
  CENTER: Pt;
  OPTION_KEYS: string[];
  DEFAULTS: Options;
  start(options?: { angles?: number[]; options?: Partial<Options> }): NapState;
  setOption(state: NapState, key: string, value: boolean): NapState;
  move(state: NapState, i: number, p: Pt): NapState;
  clamp(p: Pt): Pt;
  geometry(state: NapState): Geometry;
  sides(T: Pt[]): number[];
  describe(state: NapState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): NapCoreType => {
  const entry = (cores as unknown as Record<string, { NapFromProp1Core: NapCoreType } | undefined>)["nap-from-prop-1"];
  if (!entry?.NapFromProp1Core) {
    throw new Error(
      'the generated cores have no "nap-from-prop-1" entry yet: add ' +
      '"nap-from-prop-1/nap-from-prop-1-core.js": ["NapFromProp1Core"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.NapFromProp1Core;
};

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const pt3 = (p: Pt): Pt => ({ x: r3(p.x), y: r3(p.y) });
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 250, O = (200, 125). The blue (joints) triangle is " +
  "equilateral for every position; its sides are sqrt(3)/2 = 0.866 of the sides of the Napoleon triangle of " +
  "P0 P1 P2, and it is that triangle turned about O by 150 degrees. With Fix center on, the corners' centroid is O " +
  "and the blue triangle is centred on O; with it off the blue triangle's centre follows the corners' centroid.";

/** The picture the core computes from corners and options, rounded for reading. */
function summary(C: NapCoreType, s: NapState): Json {
  const g = C.geometry(s);
  const jointSides = C.sides(g.joints);
  const napSides = C.sides(g.centres);
  const mean = (a: number[]): number => (a[0] + a[1] + a[2]) / 3;
  const centreOf = (T: Pt[]): Pt => ({ x: (T[0].x + T[1].x + T[2].x) / 3, y: (T[0].y + T[1].y + T[2].y) / 3 });
  const jc = centreOf(g.joints);
  return {
    corners: g.P.map(pt3),
    reflected: g.M.map(pt3),
    turned: g.B.map(pt3),
    joints: g.joints.map(pt3),
    napoleon: g.centres.map(pt3),
    centroid: pt3(g.centroid),
    jointsCentre: pt3(jc),
    jointSides: jointSides.map(r3),
    napoleonSides: napSides.map(r3),
    jointsEquilateral: Math.max(...jointSides) - Math.min(...jointSides) < 1e-6,
    sideRatio: napSides[0] > 0 ? r6(mean(jointSides) / mean(napSides)) : null,
    options: s.options,
    status: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Set the corners P0 P1 P2 and return what the page draws: their reflections through O, the copies turned 60 degrees, the three joints (the blue triangle), the Napoleon triangle of the corners, side lengths and their ratio (sqrt(3)/2). Give `angles` (two angles in radians for P0 and P1 on the circle of radius 83 about O; P2 makes O the centroid) or `points` (three {x, y}, clamped to the board); omit both for angles 0 and 2. `fixCenter` (default true) is only reported, as when a corner is dragged.",
      args: '{ "angles": [0, 2], "fixCenter": true }',
      run: (args) => {
        const C = core();
        let s: NapState;
        const raw = args["points"];
        const fix = args["fixCenter"] === undefined ? true : args["fixCenter"] === true;
        if (raw !== undefined && raw !== null) {
          if (!Array.isArray(raw) || raw.length !== 3 || !raw.every((p) => isPlain(p) && finite(p.x) && finite(p.y))) {
            throw new Error(`argument "points" must be three {x, y} objects with finite numbers, got ${JSON.stringify(raw)}`);
          }
          s = C.start({ angles: [0, 0], options: { fixCenter: fix } });
          s = { ...s, points: (raw as Pt[]).map((p) => C.clamp({ x: p.x, y: p.y })), explored: false };
        } else {
          const a = args["angles"];
          const angles = a === undefined || a === null ? [0, 2] : a;
          if (!Array.isArray(angles) || angles.length !== 2 || !angles.every(finite)) {
            throw new Error(`argument "angles" must be two finite numbers, got ${JSON.stringify(a)}`);
          }
          s = C.start({ angles: angles as number[], options: { fixCenter: fix } });
        }
        return { ...summary(C, s), note: NOTE };
      },
    },

    drag_corner: {
      describe:
        "Drag corner i (0, 1 or 2) to board x, y from the opening picture (angles 0 and 2) and compare the blue triangle before and after. With Fix center (default) the page also moves corner (i+2) mod 3 so the centroid stays at O; `moved` lists where the corners ended up.",
      args: '{ "index": 0, "x": 250, "y": 60, "fixCenter": true }',
      run: (args) => {
        const C = core();
        const index = num(args, "index");
        if (!Number.isInteger(index) || index < 0 || index > 2) {
          throw new Error(`argument "index" must be 0, 1 or 2, got ${JSON.stringify(args.index)}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const fix = args["fixCenter"] === undefined ? true : args["fixCenter"] === true;
        const before = C.start({ angles: [0, 2], options: { fixCenter: fix } });
        const after = C.move(before, index, { x, y });
        const land = after.points[index];
        return {
          corner: index,
          to: pt3(land),
          clamped: land.x !== x || land.y !== y,
          before: summary(C, before),
          after: summary(C, after),
          note: "Dragging one corner turns and resizes the blue triangle but it stays equilateral. " + NOTE,
        };
      },
    },
  };
}

function savedPt(v: unknown, what: string): Pt {
  if (!isPlain(v) || !finite(v.x) || !finite(v.y)) {
    throw new Error(`saved Napoleon-from-reflected position: ${what} must be a point with finite x and y, got ${JSON.stringify(v)}`);
  }
  return { x: v.x, y: v.y };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Napoleon-from-reflected state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Napoleon-from-reflected position must be an object with points and options");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Napoleon-from-reflected position: ${why}`);
  };
  const raw = state.points;
  if (!Array.isArray(raw) || raw.length !== 3) bad(`"points" must be three corners, got ${JSON.stringify(raw)}`);
  const points = (raw as unknown[]).map((v, i) => {
    const p = savedPt(v, `points[${i}]`);
    if (p.x < C.VIEW.x || p.x > C.VIEW.x + C.VIEW.width || p.y < C.VIEW.y || p.y > C.VIEW.y + C.VIEW.height) {
      bad(`points[${i}] (${p.x}, ${p.y}) is off the 400 x 250 board`);
    }
    return p;
  });
  const opts = state.options;
  if (!isPlain(opts)) bad(`"options" must be an object, got ${JSON.stringify(opts)}`);
  const options = { ...C.DEFAULTS };
  for (const key of C.OPTION_KEYS) {
    const v = (opts as Json)[key];
    if (typeof v !== "boolean") bad(`options.${key} must be true or false, got ${JSON.stringify(v)}`);
    (options as unknown as Record<string, boolean>)[key] = v as boolean;
  }
  const s: NapState = { points, options, explored: false };
  const g = C.geometry(s);
  /* The page saves its joints; they must be what the core computes from the corners. */
  const saved = state.joints;
  let jointsAgree: boolean | null = null;
  if (Array.isArray(saved) && saved.length === 3) {
    jointsAgree = saved.every((v, i) => {
      const p = savedPt(v, `joints[${i}]`);
      return Math.hypot(p.x - g.joints[i].x, p.y - g.joints[i].y) < 1e-6;
    });
  }
  const centroidAtO = Math.hypot(g.centroid.x - g.O.x, g.centroid.y - g.O.y) < 1e-6;
  return {
    valid: true,
    ...summary(C, s),
    centroidAtO,
    savedJointsAgreeWithCore: jointsAgree,
    shownOnPage: {
      napoleonTriangle: options.napoleon,
      reflectedCopy: options.rotated,
      turnedCopy: options.reflected,
      joints: options.joints,
    },
    finished: null,
    note:
      "This is an exploration with no win or loss; the page does not save whether anything was tried, so finished is null. " +
      "shownOnPage is the checkboxes as saved and changes only what the page draws. " + NOTE,
  };
}
