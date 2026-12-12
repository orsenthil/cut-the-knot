/*
 * run_game_logic actions and saved-position reader for Siamese Triangles
 * (ParaForQuadri).
 *
 * Three of four lines meet at A and the fourth cuts them at D, C and B, so
 * the picture holds three proper triangles ABC, ACD and ABD (the fourth
 * choice is just the point A). Each triangle has an orthocenter H (where the
 * altitudes meet), a circumcenter O (where the perpendicular bisectors meet)
 * and a centroid G (the average of the corners); through each center draw the
 * line parallel to the side that triangle leaves out, and all three lines meet
 * in one point - and that point lies on the base line BD. Everything is
 * computed with the game's real core (para-for-quadri/para-for-quadri-core.js,
 * copied into src/generated/cores/ at build time as cores["para-for-quadri"]).
 * Board units: x to the right, y downwards, canvas 400 x 300, y down.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

interface Pt { x: number; y: number; }
interface QuadriState { points: Record<string, Pt>; options: Record<string, boolean>; explored: boolean; }
interface Triangle { vertices: Pt[]; H: Pt | null; O: Pt | null; G: Pt; }
interface Claims {
  baseLine: boolean;
  sharedSide: boolean;
  meetOnBD: Record<string, boolean>;
  thirdThroughMeet: Record<string, boolean>;
  euler: Record<string, boolean>;
  equalRadius: Record<string, boolean>;
}
interface Measures {
  onBD: Record<string, number>;
  third: Record<string, number>;
  euler: Record<string, number>;
  equalRadius: Record<string, number>;
}
interface Picture {
  A: Pt; B: Pt; C: Pt; D: Pt;
  triangles: Record<string, Triangle>;
  meets: Record<string, Pt | null>;
  claims: Claims;
  measures: Measures;
  tolerance: number;
}

/* Only the members of the core this module actually calls. */
interface ParaForQuadriCoreType {
  POINT_NAMES: string[];
  OPTION_NAMES: string[];
  start(options?: Record<string, boolean>): QuadriState;
  move(s: QuadriState, name: string, p: Pt): QuadriState;
  setOption(s: QuadriState, name: string, on: boolean): QuadriState;
  compute(s: QuadriState): Picture | null;
  result(s: QuadriState): null;
  describe(s: QuadriState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): ParaForQuadriCoreType => {
  const entry = (cores as unknown as Record<string, { ParaForQuadriCore: ParaForQuadriCoreType } | undefined>)["para-for-quadri"];
  if (!entry?.ParaForQuadriCore) {
    throw new Error(
      'the generated cores have no "para-for-quadri" entry yet: add ' +
      '"para-for-quadri/para-for-quadri-core.js": ["ParaForQuadriCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.ParaForQuadriCore;
};

const CENTERS = ["H", "O", "G"];
const TRIANGLES = ["ABC", "ACD", "ABD"];
const r3 = (v: number): number => Math.round(v * 1000) / 1000 + 0;
const r6 = (v: number): number => Math.round(v * 1e6) / 1e6 + 0;
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const pt = (p: Pt | null | undefined, f: (v: number) => number = r3): Pt | null =>
  p && finite(p.x) && finite(p.y) ? { x: f(p.x), y: f(p.y) } : null;
/** A non-finite measurement (a missing center) is reported as null. */
const measure = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const measures = (m: Record<string, number>): Json =>
  Object.fromEntries(Object.entries(m).map(([k, v]) => [k, measure(v)]));

const NOTE =
  "Board units: x to the right, y downwards, canvas 400 x 300. A is the point shared by three lines, E and Q3 pin the fourth line, " +
  "and Q0, Q1, Q2 pin the three lines through A. The three triangles are ABC, ACD and ABD; each leaves out one line, and the parallel " +
  "through a center of a triangle follows the line it leaves out. The claims are what the page asserts: the base line holds B, C and D, " +
  "AC is shared by ABC and ACD, the H, O and G parallels meet on BD, the third triangle's parallel passes through that same point, " +
  "H, O and G of each triangle are collinear (the Euler line), and O is equally far from all three corners.";

function asPoint(raw: unknown, label: string): Pt {
  if (Array.isArray(raw)) {
    if (raw.length !== 2 || !raw.every(finite)) {
      throw new Error(`"${label}" must be [x, y] with finite numbers, got ${JSON.stringify(raw)}`);
    }
    return { x: raw[0] as number, y: raw[1] as number };
  }
  if (isPlain(raw) && finite(raw.x) && finite(raw.y)) return { x: raw.x, y: raw.y };
  throw new Error(`"${label}" must be [x, y] or {x, y} with finite numbers, got ${JSON.stringify(raw)}`);
}

/** Override named control points exactly (no drag, so no clamping). */
function pointsFrom(C: ParaForQuadriCoreType, base: QuadriState, raw: unknown): QuadriState {
  if (raw === undefined || raw === null) return base;
  if (!isPlain(raw)) throw new Error(`argument "points" must be an object of named points, got ${JSON.stringify(raw)}`);
  const points = { ...base.points };
  for (const [name, value] of Object.entries(raw)) {
    if (!C.POINT_NAMES.includes(name)) {
      throw new Error(`unknown point "${name}": the six control points are ${C.POINT_NAMES.join(", ")}`);
    }
    points[name] = asPoint(value, `points.${name}`);
  }
  return { ...base, points };
}

/** Flip the page's show options, each one true or false. */
function optionsFrom(C: ParaForQuadriCoreType, base: QuadriState, raw: unknown): QuadriState {
  if (raw === undefined || raw === null) return base;
  if (!isPlain(raw)) throw new Error(`argument "options" must be an object of true/false, got ${JSON.stringify(raw)}`);
  let s = base;
  for (const [name, value] of Object.entries(raw)) {
    if (!C.OPTION_NAMES.includes(name)) {
      throw new Error(`unknown option "${name}": the page's options are ${C.OPTION_NAMES.join(", ")}`);
    }
    if (typeof value !== "boolean") throw new Error(`"options.${name}" must be true or false, got ${JSON.stringify(value)}`);
    s = C.setOption(s, name, value);
  }
  return s;
}

/** Everything the core can say about one picture, rounded for reading. */
function reading(C: ParaForQuadriCoreType, s: QuadriState): Json {
  const g = C.compute(s);
  if (!g) {
    return {
      usable: false,
      sentence: C.describe(s),
      reason: "Two of the four lines are parallel (or a triangle has collapsed), so the core finds no picture; move a point.",
    };
  }
  const triangles: Json = {};
  for (const key of TRIANGLES) {
    const t = g.triangles[key];
    triangles[key] = { vertices: t.vertices.map((p) => pt(p)), H: pt(t.H), O: pt(t.O), G: pt(t.G) };
  }
  return {
    usable: true,
    A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D),
    triangles,
    meetingPoints: { H: pt(g.meets.H), O: pt(g.meets.O), G: pt(g.meets.G) },
    claims: {
      baseLine: g.claims.baseLine,
      sharedSide: g.claims.sharedSide,
      meetOnBD: { ...g.claims.meetOnBD },
      thirdThroughMeet: { ...g.claims.thirdThroughMeet },
      euler: { ...g.claims.euler },
      equalRadius: { ...g.claims.equalRadius },
    },
    measures: {
      onBD: measures(g.measures.onBD),
      third: measures(g.measures.third),
      euler: measures(g.measures.euler),
      equalRadius: measures(g.measures.equalRadius),
    },
    tolerance: r6(g.tolerance),
    sentence: C.describe(s),
  };
}

/** The short version: where the parallels meet and whether that point is on BD. */
function landmarks(C: ParaForQuadriCoreType, s: QuadriState): Json {
  const g = C.compute(s);
  if (!g) return { usable: false, sentence: C.describe(s) };
  const meetOnBD: Json = {};
  const thirdThroughMeet: Json = {};
  for (const c of CENTERS) {
    meetOnBD[c] = g.claims.meetOnBD[c];
    thirdThroughMeet[c] = g.claims.thirdThroughMeet[c];
  }
  return {
    usable: true,
    meetingPoints: { H: pt(g.meets.H), O: pt(g.meets.O), G: pt(g.meets.G) },
    meetOnBD,
    thirdThroughMeet,
    sentence: C.describe(s),
  };
}

export function actions(): GameActions {
  return {
    configuration: {
      describe:
        "Describe a Siamese-triangles picture - four lines, three through A, the fourth crossing them at D, C and B - for any of the six control points A, E, Q0, Q1, Q2, Q3 given as [x, y] or {x, y} board coordinates (Q0..Q2 pin the three lines through A, E and Q3 the fourth line, and no drag is applied) and any of the page's show options; omit `points` for the opening picture. " +
        "Returns the crossings B, C, D, each triangle's H, O and G, where the H, O and G parallels meet, the page's claims and the measured distances.",
      args: '{ "points": { "A": [164, 40] }, "options": { "centroids": true, "parallelsG": true } }',
      run: (args) => {
        const C = core();
        const s = optionsFrom(C, pointsFrom(C, C.start(), args["points"]), args["options"]);
        return { points: s.points, options: s.options, ...reading(C, s), note: NOTE };
      },
    },

    move_point: {
      describe:
        "From the opening picture, move one control point (A, E or Q0..Q3) to board x, y; the core clamps it 14 board units inside the 400 x 300 board. " +
        "Returns where it was placed, whether the H, O and G parallels meet on BD before and after, and the whole picture after the move.",
      args: '{ "point": "A", "x": 120, "y": 60 }',
      run: (args) => {
        const C = core();
        const name = String(args["point"] ?? "").toUpperCase();
        if (!C.POINT_NAMES.includes(name)) {
          throw new Error(`argument "point" must be one of ${C.POINT_NAMES.join(", ")}, got ${JSON.stringify(args["point"])}`);
        }
        const x = num(args, "x");
        const y = num(args, "y");
        const before = C.start();
        const after = C.move(before, name, { x, y });
        return {
          moved: name,
          requested: { x, y },
          placedAt: pt(after.points[name]),
          before: landmarks(C, before),
          after: landmarks(C, after),
          picture: reading(C, after),
          note: "Only the moved point changes; the four lines are recomputed from all six points. " + NOTE,
        };
      },
    },
  };
}

/** A saved {x, y}, or a clear error naming the field. */
function savedPoint(raw: unknown, label: string): Pt {
  if (!isPlain(raw) || !finite(raw.x) || !finite(raw.y)) {
    throw new Error(`saved Siamese Triangles position: "${label}" must be a point with finite x and y, got ${JSON.stringify(raw)}`);
  }
  return { x: raw.x, y: raw.y };
}

/** Saved fields echoed back, with a fresh core reading of the same picture. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Siamese Triangles state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Siamese Triangles position must be an object");
  const C = core();

  const rawPoints = state.points;
  if (!isPlain(rawPoints)) {
    throw new Error(`saved Siamese Triangles position: "points" must be an object with ${C.POINT_NAMES.join(", ")}`);
  }
  const points: Record<string, Pt> = {};
  for (const name of C.POINT_NAMES) points[name] = savedPoint(rawPoints[name], `points.${name}`);

  const rawOptions = state.options;
  if (!isPlain(rawOptions)) {
    throw new Error(`saved Siamese Triangles position: "options" must be an object of true/false for ${C.OPTION_NAMES.join(", ")}`);
  }
  const options: Record<string, boolean> = {};
  for (const [name, value] of Object.entries(rawOptions)) {
    if (!C.OPTION_NAMES.includes(name)) {
      throw new Error(`saved Siamese Triangles position: unknown option "${name}"; the page's options are ${C.OPTION_NAMES.join(", ")}`);
    }
    if (typeof value !== "boolean") {
      throw new Error(`saved Siamese Triangles position: "options.${name}" must be true or false, got ${JSON.stringify(value)}`);
    }
    options[name] = value;
  }
  const defaults = C.start().options;
  for (const name of C.OPTION_NAMES) if (!(name in options)) options[name] = defaults[name];

  const explored = state.explored;
  if (explored !== undefined && typeof explored !== "boolean") {
    throw new Error(`saved Siamese Triangles position: "explored" must be true or false, got ${JSON.stringify(explored)}`);
  }
  const s: QuadriState = { points, options, explored: explored === true };

  return {
    valid: true,
    stateVersion,
    points,
    options,
    explored: s.explored,
    ...reading(C, s),
    result: C.result(s),
    finished: null,
    note:
      "An exploration with no win or loss. The reading is recomputed by the page's core from the saved points and options alone. " +
      NOTE,
  };
}
