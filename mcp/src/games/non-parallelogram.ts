/*
 * run_game_logic actions and saved-position reader for Non Parallelogram.
 *
 * The real core is non-parallelogram/non-parallelogram-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are board units of the page's 480 x 300 viewBox, y downward.
 *
 * ABC is isosceles with AB = AC and D lies on the base BC. C' is the mirror
 * image of C in the perpendicular bisector of AD, so reflection swaps A and D
 * and carries AC onto DC'. Hence AB = DC' and the opposite angles at B and C'
 * are equal — yet ABDC' is a parallelogram only when D is the midpoint of BC
 * (x = 240). The page's "midpoint of AB" is a slip: D is not on AB at all.
 * This is an illustration, so there is no win or loss. See _shared.ts for the
 * shape of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; statement: boolean; hint: boolean };
type State = { A: Pt; B: Pt; C: Pt; D: Pt; options: Options; explored: boolean };
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt; Cp: Pt; H: Pt; M: Pt; N: Pt; P: Pt;
  ab: number; dc: number; angleAtB: number; angleAtCp: number;
  tD: number; parallelogram: boolean;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  AXIS_X: number; BASE_Y: number; LEFT_X: number; RIGHT_X: number;
  D_START_X: number; PAD: number; DEG: number;
  point(x: number, y: number): Pt;
  dist(p: Pt, q: Pt): number;
  start(options?: Json): State;
  move(state: State, name: string, p: Pt): State;
  setOption(state: State, name: string, on: boolean): State;
  geometry(state: State): Geometry | null;
  compute(a: Pt, b: Pt, c: Pt, d: Pt): Geometry | null;
  result(state: State): null;
  describe(state: State): string;
};

const core = (): Core =>
  cores["non-parallelogram"].NonParallelogramCore as unknown as Core;

const NAMES = ["A", "B", "C", "D"] as const;
const OPTION_KEYS = ["names", "statement", "hint"] as const;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const maybe = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? r6(v) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const degrees = (radians: number | null | undefined): number | null =>
  radians !== null && radians !== undefined && Number.isFinite(radians)
    ? r6(radians * (180 / Math.PI)) : null;

/** [x, y] or { x, y }, with finite coordinates. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    x = num(o, "x"); y = num(o, "y");
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`${label} needs finite numeric x and y`);
  }
  return { x, y };
}

function readPointOrNull(raw: unknown): Pt | null {
  try {
    return readPoint(raw, "saved point");
  } catch {
    return null;
  }
}

/** Options from an object, rejecting anything but true/false. */
function readOptions(C: Core, s: State, opts: Json, where: string): State {
  for (const key of OPTION_KEYS) {
    const v = opts[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`${where}.${key} must be true or false`);
    s = C.setOption(s, key, v as boolean);
  }
  return s;
}

/**
 * A real core state: start(), then apply the supplied drags with the core's
 * own move (which keeps A on the altitude and B, C, D on the base, with B and
 * C mirrored), then the supplied checkbox values with setOption.
 */
function buildState(C: Core, points: Json, opts: Json, where: string): State {
  let s = C.start({});
  for (const name of NAMES) {
    const raw = points[name];
    if (raw !== undefined && raw !== null) {
      s = C.move(s, name, readPoint(raw, `${where}.${name}`));
    }
  }
  return readOptions(C, s, opts, where);
}

/** Everything the core measures at one figure, in tutor-friendly units. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  if (!g) {
    return {
      finite: false,
      points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
      constructed: { Cp: null, M: null, N: null, P: null, H: null },
      oppositeSides: null,
      oppositeAngles: null,
      dFractionOnBC: null,
      parallelogram: null,
      status: C.describe(s),
      note: "The figure is degenerate: keep A off the base, keep B and C apart, and keep D away from C.",
    };
  }
  return {
    finite: true,
    points: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    constructed: { Cp: pt(g.Cp), M: pt(g.M), N: pt(g.N), P: pt(g.P), H: pt(g.H) },
    oppositeSides: {
      AB: r6(g.ab), DCp: r6(g.dc), equal: Math.abs(g.ab - g.dc) <= 1e-6,
    },
    oppositeAngles: {
      atBDegrees: degrees(g.angleAtB), atCpDegrees: degrees(g.angleAtCp),
      equal: Math.abs(g.angleAtB - g.angleAtCp) <= 1e-9,
    },
    dFractionOnBC: r6(g.tD),
    parallelogram: g.parallelogram,
    status: C.describe(s),
    note: "Reflection in the perpendicular bisector of AD swaps A with D and sends C to C', carrying AC onto DC'; since ABC is isosceles, AB = DC' and the opposite angles at B and C' match even when the shape is not a parallelogram.",
  };
}

const EQUALITY_NOTE =
  "Because AB = AC and reflection in the perpendicular bisector of AD carries AC onto DC', the two opposite sides AB and DC' are always equal; the angle at B equals the angle at C' because ∠ABC = ∠ACB = ∠ACD = ∠DC'A. These equalities hold for every position of D on the base, not just the parallelogram one.";

const MIDPOINT_NOTE =
  "D slides along BC, so the page's 'midpoint of AB' is a slip — the shape becomes a parallelogram exactly when D is the midpoint of BC (x = 240, fraction 0.5). Every other position is a non-parallelogram that still has equal opposite sides and equal opposite angles, so such shapes form a whole continuum.";

export function actions(): GameActions {
  return {
    equal_sides_and_angles: {
      describe:
        "For isosceles ABC with D on base BC and C' the mirror of C in the perpendicular bisector of AD, measure AB and DC' and the two opposite angles at B and C' with the real core, and report whether ABDC' is nevertheless a parallelogram. Give A, B, C, D as [x, y] or { x, y } in the 480 x 300 board (y downward), omitting any to use the live page's saved position; A is kept on the altitude x = 240 and B, C, D on the base y = 250 with B and C mirrored, as dragging does.",
      args: '{ "A": { "x": 240, "y": 150 }, "B": { "x": 80, "y": 250 }, "C": { "x": 400, "y": 250 }, "D": { "x": 280, "y": 250 } }',
      run: (args) => {
        const C = core();
        const s = buildState(C, args, args, "argument");
        return {
          board: C.VIEW,
          reading: reading(C, s),
          note: EQUALITY_NOTE
            + (C.geometry(s)?.parallelogram
              ? " Here D is at the midpoint of BC, so both pairs of opposite sides are parallel and this one shape IS a parallelogram."
              : " Here D is not at the midpoint of BC, so only one pair of opposite sides is equal and the figure is not a parallelogram."),
        };
      },
    },

    midpoint_condition: {
      describe:
        "Slide D along base BC with the real core's move and report, for each fraction t of the way from B to C, the measured AB and DC', the two opposite angles, and whether ABDC' is a parallelogram. This shows a continuum of non-parallelograms with equal opposite sides and angles and that a parallelogram appears only at t = 0.5 (the midpoint of BC, x = 240), since the page's 'midpoint of AB' is a slip; pass t between 0 and 1 to test one position, or omit it for the default sweep.",
      args: '{}',
      run: (args) => {
        const C = core();
        const base = buildState(C, args, args, "argument");
        const t = args.t === undefined || args.t === null
          ? null : num(args, "t");
        if (t !== null && !(t > 0 && t < 1)) {
          throw new Error('argument "t" must be a number strictly between 0 and 1 (D must stay between B and C)');
        }
        const fractions = t === null ? [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9] : [t];
        const rows = fractions.map((f) => {
          const d = C.point(base.B.x + f * (base.C.x - base.B.x),
            base.B.y + f * (base.C.y - base.B.y));
          const r = reading(C, C.move(base, "D", d));
          return { t: r6(f), ...r };
        });
        const onlyAtMidpoint = rows.every((r) =>
          r.parallelogram === null || r.parallelogram === (Math.abs(r.t - 0.5) < 1e-9));
        return {
          board: C.VIEW,
          altitudeX: C.AXIS_X,
          baseY: C.BASE_Y,
          midpointOfBC: { x: C.AXIS_X, y: C.BASE_Y },
          rows,
          onlyAtMidpoint,
          note: MIDPOINT_NOTE
            + " At every tested t the opposite sides and angles are equal; only the t = 0.5 row flips the parallelogram flag.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, plus a fresh core reading of that figure. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Non Parallelogram state version ${stateVersion}`);
  }
  const C = core();
  const src: Json = state && typeof state === "object" && !Array.isArray(state) ? state : {};
  const savedOpts: Json = src.options && typeof src.options === "object" && !Array.isArray(src.options)
    ? src.options as Json : {};
  const s = buildState(C, src, savedOpts, "saved state");
  const r = reading(C, s);

  const savedCp = readPointOrNull(src.Cp);
  const savedM = readPointOrNull(src.M);
  const savedN = readPointOrNull(src.N);
  const savedP = readPointOrNull(src.P);
  const same = (a: Pt | null, b: Pt | null): boolean | null =>
    !a || !b ? (a === b ? true : null) : C.dist(a, b) <= 1e-3;
  const constructed = r.constructed as Record<string, Pt | null>;

  return {
    stateVersion,
    // The fields the page saved with Track.state, unchanged.
    A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D),
    Cp: savedCp, M: savedM, N: savedN, P: savedP,
    options: { names: s.options.names, statement: s.options.statement, hint: s.options.hint },
    parallelogram: typeof src.parallelogram === "boolean" ? src.parallelogram : null,
    reading: r,
    matchesSaved: {
      Cp: same(savedCp, constructed.Cp),
      M: same(savedM, constructed.M),
      N: same(savedN, constructed.N),
      P: same(savedP, constructed.P),
      parallelogram: typeof src.parallelogram === "boolean" && r.parallelogram !== null
        ? src.parallelogram === r.parallelogram : null,
    },
    note: "Track.state saved A, B, C, D on the board together with the derived C', M, N, P, the three checkboxes and the parallelogram flag; the core rebuilds C', M, N, P and the flag from A, B, C, D alone. "
      + MIDPOINT_NOTE,
  };
}
