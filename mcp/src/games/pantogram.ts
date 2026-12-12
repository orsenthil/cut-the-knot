/*
 * run_game_logic actions and saved-position reader for Pantogram.
 *
 * Everything is computed with the game's real core
 * (pantogram/pantogram-core.js, copied into src/generated/cores/ at build time
 * as cores["pantogram"]). A pantograph is a jointed parallelogram: A is the
 * fixed pivot, B one pencil and C the other, and D, E, F are the joints
 * between them (D slides on the line AF, E on the line CF). The bars keep BE
 * parallel to AF and BD parallel to CF, so the triangles ACF and ABD are
 * similar and C = A + k (B - A) with k = AF/AD = AC/AB: C is the image of B
 * under a zoom (a homothety) with centre A. The page calls AD/AF the ratio
 * alpha and checks AB/AC and EF/CF against it. Board units: x to the right,
 * y downwards, canvas 600 x 500. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }

interface PantState {
  A: Pt; B: Pt; C: Pt; D: Pt; E: Pt; F: Pt;
  ADF: number; AD: number; BD: number; AF: number; CF: number;
}

interface Measurements {
  AD: number; BD: number; AF: number; CF: number; EF: number; AB: number; AC: number;
  ADF: number; alpha: number;
}

interface Claims {
  beParallelAF: boolean;
  bdParallelCF: boolean;
  collinear: boolean;
  adOverAFequalsEFoverCF: boolean;
  abOverACequalsADOverAF: boolean;
  cIsHomotheticImageOfB: boolean;
  all: boolean;
}

interface PantogramCoreType {
  start(options?: { width?: number; height?: number }): PantState;
  drag(s: PantState, name: string, target: Pt): PantState | null;
  draggable: string[];
  measurements(s: PantState): Measurements;
  claims(s: PantState): Claims;
  result(s: PantState): null;
  distance(p: Pt, q: Pt): number;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): PantogramCoreType => {
  const entry = (cores as unknown as Record<string, { PantogramCore: PantogramCoreType } | undefined>)["pantogram"];
  if (!entry?.PantogramCore) {
    throw new Error(
      'the generated cores have no "pantogram" entry yet: add ' +
      '"pantogram/pantogram-core.js": ["PantogramCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.PantogramCore;
};

const POINT_KEYS = ["A", "B", "C", "D", "E", "F"] as const;
type PointName = (typeof POINT_KEYS)[number];

const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r3OrNull = (v: number): number | null => (Number.isFinite(v) ? r3(v) : null);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt): Pt | null => (finite(p.x) && finite(p.y) ? { x: r3(p.x), y: r3(p.y) } : null);
const ratio = (u: number, v: number): number | null => (v !== 0 && Number.isFinite(u / v) ? r3(u / v) : null);

const NOTE =
  "Board units: x to the right, y downwards, canvas 600 x 500. A is the fixed pivot, B and C the two pencils, and " +
  "D, E, F the joints (D slides on AF, E on CF). The linkage keeps C = A + k (B - A) with k = AF/AD = AC/AB, " +
  "so the page calls AD/AF the ratio alpha and checks AB/AC and EF/CF against it; the claims are that test.";

/** The picture the core computes from a position, rounded for reading. */
function summary(C: PantogramCoreType, s: PantState): Json {
  const m = C.measurements(s);
  const points: Json = {};
  for (const k of POINT_KEYS) points[k] = pt(s[k]);
  return {
    ...points,
    ADF: r3OrNull(s.ADF),
    zoom: r3OrNull(m.ADF),
    alpha: r3OrNull(m.alpha),
    AD: r3OrNull(m.AD),
    BD: r3OrNull(m.BD),
    AF: r3OrNull(m.AF),
    CF: r3OrNull(m.CF),
    EF: r3OrNull(m.EF),
    AB: r3OrNull(m.AB),
    AC: r3OrNull(m.AC),
    ratios: {
      ABoverAC: ratio(m.AB, m.AC),
      ADoverAF: ratio(m.AD, m.AF),
      EFoverCF: ratio(m.EF, m.CF),
    },
    claims: C.claims(s),
  };
}

/** Six [x, y] pairs in the order A, B, C, D, E, F, plus an optional cached zoom factor. */
function stateFrom(C: PantogramCoreType, raw: unknown, adfArg: unknown): PantState {
  if (!Array.isArray(raw) || raw.length !== 6) {
    throw new Error(`argument "points" must be 6 [x, y] pairs in the order A, B, C, D, E, F, got ${JSON.stringify(raw)}`);
  }
  const P = {} as Record<PointName, Pt>;
  raw.forEach((v, i) => {
    if (!Array.isArray(v) || v.length !== 2 || !v.every(finite)) {
      throw new Error(`points[${i}] must be a pair of finite numbers, got ${JSON.stringify(v)}`);
    }
    P[POINT_KEYS[i]] = { x: v[0] as number, y: v[1] as number };
  });
  const AD = C.distance(P.A, P.D), BD = C.distance(P.B, P.D);
  const AF = C.distance(P.A, P.F), CF = C.distance(P.C, P.F);
  let ADF: number;
  if (adfArg === undefined || adfArg === null) {
    if (AD === 0) throw new Error('cannot default "ADF" to AF/AD: A and D coincide, pass ADF explicitly');
    ADF = AF / AD;
  } else {
    ADF = num({ ADF: adfArg }, "ADF");
    if (ADF === 0) throw new Error('argument "ADF" must be non-zero');
  }
  return { ...P, ADF, AD, BD, AF, CF };
}

export function actions(): GameActions {
  return {
    drag_joint: {
      describe:
        "From the opening linkage, drag one joint (`joint`: B, C, D, E or F; A is the fixed pivot) to board x, y and let the core rebuild the rest of the pantograph. Returns the joints before and after with the bar lengths and the three ratios AB/AC, AD/AF, EF/CF. A drag that would fold the linkage flat is refused by the core and reported as such.",
      args: '{ "joint": "B", "x": 200, "y": 420 }',
      run: (args) => {
        const C = core();
        const joint = String(args["joint"] ?? "").toUpperCase();
        if (C.draggable.indexOf(joint) < 0) {
          throw new Error(`argument "joint" must be one of ${C.draggable.join(", ")}, got ${JSON.stringify(args["joint"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.drag(before, joint, { x, y });
        if (!after) {
          return {
            dragged: joint,
            to: { x: r3(x), y: r3(y) },
            refused: true,
            before: summary(C, before),
            note: "The core refuses this drag: it would leave the linkage degenerate (a zero length or coincident joints). " + NOTE,
          };
        }
        return {
          dragged: joint,
          to: { x: r3(x), y: r3(y) },
          refused: false,
          before: summary(C, before),
          after: summary(C, after),
          note: NOTE,
        };
      },
    },

    check_linkage: {
      describe:
        "Measure a pantograph linkage from the six joint positions A, B, C, D, E, F (board units, A the fixed pivot) and, optionally, the cached zoom factor `ADF` (default AF/AD). Returns the bar lengths, the ratios AB/AC, AD/AF, EF/CF and which of the page's claims hold: BE parallel AF, BD parallel CF, A, B, C collinear, and C the zoomed image of B about A.",
      args:
        '{ "points": [[50, 458], [154, 454], [258, 450], [102.032, 333.832], [206.032, 329.832], [154.064, 209.664]] }',
      run: (args) => {
        const C = core();
        const s = stateFrom(C, args["points"], args["ADF"]);
        return { ...summary(C, s), note: NOTE };
      },
    },
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Pantogram state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Pantogram position must be an object");
  const C = core();
  const bad = (why: string): never => {
    throw new Error(`saved Pantogram position: ${why}`);
  };
  const P = {} as Record<PointName, Pt>;
  for (const k of POINT_KEYS) {
    const v = state[k];
    if (!isPlain(v)) bad(`"${k}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    const p = v as Json;
    if (!finite(p.x) || !finite(p.y)) bad(`"${k}" must be a point with finite x and y, got ${JSON.stringify(v)}`);
    P[k] = { x: p.x as number, y: p.y as number };
  }
  const numberField = (k: "ADF" | "AD" | "BD" | "AF" | "CF"): number => {
    const v = state[k];
    if (!finite(v)) bad(`"${k}" must be a finite number, got ${JSON.stringify(v)}`);
    return v as number;
  };
  const s: PantState = {
    ...P,
    ADF: numberField("ADF"),
    AD: numberField("AD"),
    BD: numberField("BD"),
    AF: numberField("AF"),
    CF: numberField("CF"),
  };
  return {
    valid: true,
    ...summary(C, s),
    result: C.result(s),
    finished: null,
    note:
      "Pantogram is a demonstration with no win or loss, so result and finished are null. The six points and ADF are " +
      "the saved fields; the lengths are recomputed from the points by the core and the claims are the page's " +
      "\"Check the claims\" test. " + NOTE,
  };
}
