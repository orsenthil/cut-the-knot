/*
 * run_game_logic actions and saved-position reader for Two Intersecting
 * Circles (Bogomolny's applet TwoIntersectingCircles).
 *
 * The real core is two-intersecting-circles/two-intersecting-circles-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by it. Coordinates are board units of the page's 400 x 300 SVG,
 * with y down.
 *
 * Two circles meet at C and D: the circle through A, C, D has centre P and
 * the circle through B, C, D has centre Q, where A, B and C lie on one line.
 * O is the midpoint of PQ, and the third (dashed) circle is centred at O
 * through C and D. The point of the picture is that this third circle meets
 * line AB again at T, the midpoint of AB: OT = OC, checked here as a
 * residual. The hint feet are also measured: Y (from P) is the midpoint of
 * AC, Z (from Q) the midpoint of BC, and X (from O) the midpoint of CT.
 * Dragging follows the applet too: dragging A slides B to the second meeting
 * of line AC with the old circle through B, C, D (so that circle does not
 * change), and symmetrically for B; C stays on line AB and D moves freely.
 *
 * This is an illustration (kind "demo"), so there is no win or loss. See
 * _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  options: { names: boolean; hint: boolean };
  explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  P: Pt; Q: Pt; O: Pt;
  circleA: Circle; circleB: Circle; circle: Circle;
  T: Pt; X: Pt; Y: Pt; Z: Pt;
};
type Core = {
  VIEW: { x: number; y: number; width: number; height: number };
  PAD: number;
  start(options?: { names?: boolean; hint?: boolean }): State;
  reset(state: State): State;
  setOption(state: State, name: string, on: boolean): State;
  geometry(state: State): Geometry | null;
  move(state: State, name: string, p: Pt): State;
  describe(state: State): string;
  clamp(p: Pt): Pt;
  foot(p: Pt, a: Pt, b: Pt): Pt;
  midpoint(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
};

const core = (): Core =>
  (
    cores as unknown as Record<string, { TwoIntersectingCirclesCore: Core }>
  )["two-intersecting-circles"].TwoIntersectingCirclesCore;

const EPS = 1e-9;
const TOL = 1e-6;
const NO_GAME =
  "This is an illustration (a demo), so there is no win or loss; the tracker records exploration.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x), y: round(p.y) }
    : null;
const circleOut = (ci: Circle): { centre: Pt | null; radius: number } => ({
  centre: pt(ci.c),
  radius: round(ci.r),
});

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (
    raw === null || raw === undefined || typeof raw === "boolean" ||
    typeof raw === "object"
  ) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string): Pt {
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label);
    y = coord(raw[1], label);
  } else if (raw && typeof raw === "object") {
    const o = raw as Json;
    x = coord(o.x, label);
    y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

function maybePoint(raw: unknown): Pt | null {
  try {
    return readPoint(raw, "saved point");
  } catch {
    return null;
  }
}

function maybeCircle(raw: unknown): Circle | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const c = maybePoint((raw as Json).c);
  const r = Number((raw as Json).r);
  return c && Number.isFinite(r) && r >= 0 ? { c, r } : null;
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be true or false, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * Start at the applet's opening picture and place the points that are given.
 * Omitted points keep their opening positions (A (80, 200), B (300, 200),
 * C (400/3, 200), D (400/3, 100) on the 400 x 300 board).
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error(
      'arguments must be an object with A, B, C, D points ([x, y] or { x, y }) and optional names, hint, explored',
    );
  }
  const seed = C.start({
    names: readBool(args.names, 'argument "names"', true),
    hint: readBool(args.hint, 'argument "hint"', false),
  });
  const s: State = { ...seed };
  for (const name of ["A", "B", "C", "D"] as const) {
    const v = args[name];
    if (v !== undefined && v !== null) s[name] = readPoint(v, `argument "${name}"`);
  }
  s.explored = readBool(args.explored, 'argument "explored"', seed.explored);
  return s;
}

/** Where C sits on line AB: parameter t (A at 0, B at 1), and a name for it. */
function cAlong(C: Core, s: State): { onLine: boolean; t: number | null; where: string | null; distanceOffLine: number } {
  const ab = C.dist(s.A, s.B);
  const off = C.dist(s.C, C.foot(s.C, s.A, s.B));
  if (ab < EPS) return { onLine: false, t: null, where: null, distanceOffLine: round(off) };
  const vx = s.B.x - s.A.x;
  const vy = s.B.y - s.A.y;
  const t = ((s.C.x - s.A.x) * vx + (s.C.y - s.A.y) * vy) / (vx * vx + vy * vy);
  const onLine = off < TOL;
  let where: string | null = null;
  if (onLine) {
    if (Math.abs(t) < TOL) where = "at A";
    else if (Math.abs(t - 1) < TOL) where = "at B";
    else if (Math.abs(t - 0.5) < TOL) where = "midpoint of AB (C = T)";
    else if (t > 0 && t < 1) where = "between A and B";
    else if (t < 0) where = "past A, outside segment AB";
    else where = "past B, outside segment AB";
  }
  return { onLine, t: round(t), where, distanceOffLine: round(off) };
}

function spread(values: number[]): number {
  return Math.max(...values) - Math.min(...values);
}

/** One geometry() call on a state, with the theorem's checks measured on it. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const description = C.describe(s);
  const along = cAlong(C, s);
  const base = {
    points: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
    options: { names: s.options.names, hint: s.options.hint },
    explored: s.explored,
    board: { width: C.VIEW.width, height: C.VIEW.height, pad: C.PAD },
    cOnLineAB: along.onLine,
    distanceCToLineAB: along.distanceOffLine,
    cParameterAlongAB: along.t,
    cAlongAB: along.where,
    describe: description,
  };
  if (!g) {
    return {
      ...base,
      defined: false,
      valid: false,
      P: null, Q: null, O: null, T: null, X: null, Y: null, Z: null,
      circles: null,
      lengths: null,
      checks: null,
      theoremHolds: false,
      tangentCase: null,
      residualOTminusOC: null,
      residualOCminusOD: null,
      note:
        `${description} The core defines no circles here (A and B together, or A, C, D or ` +
        `B, C, D on one line), so there is no midpoint claim to check. ${NO_GAME}`,
    };
  }
  const checks = {
    tIsMidpointOfAB: C.dist(g.T, C.midpoint(g.A, g.B)) < TOL,
    otEqualsOc: Math.abs(C.dist(g.O, g.T) - C.dist(g.O, g.C)) < TOL,
    ocEqualsOd: Math.abs(C.dist(g.O, g.C) - C.dist(g.O, g.D)) < TOL,
    pEquidistantFromACD: spread([C.dist(g.P, g.A), C.dist(g.P, g.C), C.dist(g.P, g.D)]) < TOL,
    qEquidistantFromBCD: spread([C.dist(g.Q, g.B), C.dist(g.Q, g.C), C.dist(g.Q, g.D)]) < TOL,
    yIsMidpointOfAC: C.dist(g.Y, C.midpoint(g.A, g.C)) < TOL,
    zIsMidpointOfBC: C.dist(g.Z, C.midpoint(g.B, g.C)) < TOL,
    xIsMidpointOfCT: C.dist(g.X, C.midpoint(g.C, g.T)) < TOL,
    xIsMidpointOfYZ: C.dist(g.X, C.midpoint(g.Y, g.Z)) < TOL,
    oIsMidpointOfPQ: C.dist(g.O, C.midpoint(g.P, g.Q)) < TOL,
  };
  const theoremHolds = along.onLine && Object.values(checks).every(Boolean);
  const tangentCase = C.dist(g.T, g.C) < TOL;
  const residualOT = C.dist(g.O, g.T) - C.dist(g.O, g.C);
  const residualOCOD = C.dist(g.O, g.C) - C.dist(g.O, g.D);
  let note: string;
  if (!along.onLine) {
    note =
      `C is ${along.distanceOffLine} units off line AB, so the picture's premise (A, B and C on ` +
      `one line) fails and the midpoint claim need not hold: OT - OC = ${sig(residualOT)}, ` +
      `OC - OD = ${sig(residualOCOD)}. Move C onto line AB (the page keeps it there). ${NO_GAME}`;
  } else if (tangentCase) {
    note =
      `Here C is itself the midpoint of AB, so T = C and the dashed circle's two meetings with ` +
      `line AB coincide (the tangent case): OT = OC = ${round(C.dist(g.O, g.C))}, and X = C = T. ` +
      `Otherwise the checks hold: Y is the midpoint of AC, Z of BC, and X of CT, with ` +
      `OT - OC = ${sig(residualOT)} and OC - OD = ${sig(residualOCOD)}. ${NO_GAME}`;
  } else if (theoremHolds) {
    note =
      `P (${g.P.x.toFixed(2)}, ${g.P.y.toFixed(2)}) is the centre of the circle through A, C, D and ` +
      `Q (${g.Q.x.toFixed(2)}, ${g.Q.y.toFixed(2)}) of the circle through B, C, D; O, their midpoint, is ` +
      `at (${g.O.x.toFixed(2)}, ${g.O.y.toFixed(2)}). The dashed circle centred at O has radius ` +
      `OC = ${round(C.dist(g.O, g.C))} = OD, and T, the midpoint of AB at ` +
      `(${g.T.x.toFixed(2)}, ${g.T.y.toFixed(2)}), lies on it too: OT - OC = ${sig(residualOT)} ` +
      `(OC - OD = ${sig(residualOCOD)}). The hint feet check out: Y is the midpoint of AC, Z of BC, ` +
      `and X the midpoint of CT. C sits ${along.where} on line AB. ${NO_GAME}`;
  } else {
    note =
      `The core drew the circles, but a check failed (OT - OC = ${sig(residualOT)}, ` +
      `OC - OD = ${sig(residualOCOD)}); see the checks object. ${NO_GAME}`;
  }
  return {
    ...base,
    defined: true,
    valid: true,
    P: pt(g.P),
    Q: pt(g.Q),
    O: pt(g.O),
    T: pt(g.T),
    X: pt(g.X),
    Y: pt(g.Y),
    Z: pt(g.Z),
    circles: {
      throughACD: circleOut(g.circleA),
      throughBCD: circleOut(g.circleB),
      dashedThroughCD: circleOut(g.circle),
    },
    lengths: {
      AB: round(C.dist(g.A, g.B)),
      AC: round(C.dist(g.A, g.C)),
      BC: round(C.dist(g.B, g.C)),
      CD: round(C.dist(g.C, g.D)),
      OC: round(C.dist(g.O, g.C)),
      OD: round(C.dist(g.O, g.D)),
      OT: round(C.dist(g.O, g.T)),
    },
    checks,
    theoremHolds,
    tangentCase,
    residualOTminusOC: sig(residualOT),
    residualOCminusOD: sig(residualOCOD),
    note,
  };
}

export function actions(): GameActions {
  return {
    measure_midpoint_circle: {
      describe:
        "For points A, B, C, D on the page's 400 x 300 board (each [x, y] or { x, y }; omitted points use the opening picture), run the real core and report the centres P (circle through A, C, D) and Q (through B, C, D), their midpoint O, the three circles, T the midpoint of AB, the hint feet X, Y, Z, and residuals checking OT = OC and OC = OD plus the feet-as-midpoints checks. It also says where C sits on line AB (between A and B, past A or B, or at the midpoint where T = C); if no circles are defined (for example D on line AB) it returns defined:false with the core's reason instead of guessing.",
      args: '{"A":[80,200],"B":[300,200],"C":[140,200],"D":[140,95]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        return reading(C, s);
      },
    },

    drag_and_measure: {
      describe:
        "Drag one point exactly as the page does: give a starting configuration as in measure_midpoint_circle plus point (\"A\", \"B\", \"C\" or \"D\") and to ([x, y] or { x, y}). Dragging A slides B to the second meeting of line AC with the old circle through B, C, D, so circle B is unchanged (and symmetrically for B); C is projected onto line AB and D moves freely, with everything clamped into the padded board. Reports the before and after points, which companion point slid and how far, and the after-drag geometry with the same OT = OC checks.",
      args: '{"A":[80,200],"B":[300,200],"C":[140,200],"D":[140,95],"point":"A","to":[60,150]}',
      run: (args) => {
        const C = core();
        const before = buildState(C, args);
        const nameRaw = args.point;
        if (nameRaw === undefined || nameRaw === null) {
          throw new Error('missing required argument "point" (one of "A", "B", "C", "D")');
        }
        if (typeof nameRaw !== "string" || !["A", "B", "C", "D"].includes(nameRaw)) {
          throw new Error(
            `argument "point" must be one of "A", "B", "C", "D", got ${JSON.stringify(nameRaw)}`,
          );
        }
        if (args.to === undefined || args.to === null) {
          throw new Error('missing required argument "to" (the drag target, [x, y] or { x, y })');
        }
        const target = readPoint(args.to, 'argument "to"');
        const after = C.move(before, nameRaw, target);
        const companion = nameRaw === "A" ? "B" : nameRaw === "B" ? "A" : null;
        const companionMoved = companion
          ? round(C.dist(before[companion], after[companion]))
          : null;
        const dragRule =
          nameRaw === "A"
            ? "Dragging A slides B along the unchanged circle through B, C, D to the second meeting of line AC with it."
            : nameRaw === "B"
              ? "Dragging B slides A along the unchanged circle through A, C, D to the second meeting of line BC with it."
              : nameRaw === "C"
                ? "Dragging C keeps it on line AB: the core projects the target onto AB and clamps it along the line inside the board."
                : "Dragging D moves it freely (clamped into the padded board); A, B and C stay put.";
        return {
          dragged: nameRaw,
          requestedTo: pt(target),
          landedAt: pt(after[nameRaw as "A" | "B" | "C" | "D"]),
          companionSlid: companion,
          companionMovedBy: companionMoved,
          dragRule,
          before: reading(C, before),
          after: reading(C, after),
          note: `${dragRule} The after-drag reading repeats the OT = OC midpoint checks. ${NO_GAME}`,
        };
      },
    },
  };
}

/**
 * Echo the saved position, then rebuild it with the core from A, B, C, D and
 * measure the same theorem on the rebuilt picture. The page saves the
 * derived points P, Q, O, T, X, Y, Z and the three circles when the picture
 * is defined (and only A, B, C, D, options, explored when it is not), so the
 * saved derived values are compared with the rebuilt ones.
 */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(
      `unsupported Two Intersecting Circles state version ${stateVersion}; this reader understands version 1`,
    );
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error(
      "malformed saved position for two-intersecting-circles: expected the object Track.state saved, with points A, B, C and D",
    );
  }
  const C = core();
  const seed = C.start({});
  const savedState: State = {
    A: readPoint(state.A, "saved point A"),
    B: readPoint(state.B, "saved point B"),
    C: readPoint(state.C, "saved point C"),
    D: readPoint(state.D, "saved point D"),
    options: seed.options,
    explored: seed.explored,
  };
  const rawOptions = state.options;
  if (rawOptions !== undefined && rawOptions !== null) {
    if (typeof rawOptions !== "object" || Array.isArray(rawOptions)) {
      throw new Error(
        `malformed saved position for two-intersecting-circles: saved "options" must be an object, got ${JSON.stringify(rawOptions)}`,
      );
    }
    const o = rawOptions as Json;
    savedState.options = {
      names: readBool(o.names, 'saved option "names"', seed.options.names),
      hint: readBool(o.hint, 'saved option "hint"', seed.options.hint),
    };
  }
  const exploredSaved =
    state.explored === undefined || state.explored === null ? null : state.explored;
  if (exploredSaved !== null && typeof exploredSaved !== "boolean") {
    throw new Error(
      `malformed saved position for two-intersecting-circles: saved "explored" must be true or false, got ${JSON.stringify(exploredSaved)}`,
    );
  }
  savedState.explored = exploredSaved ?? false;

  const r = reading(C, savedState);
  const saved = {
    A: pt(savedState.A),
    B: pt(savedState.B),
    C: pt(savedState.C),
    D: pt(savedState.D),
    options: { names: savedState.options.names, hint: savedState.options.hint },
  };

  // Compare any saved derived points/circles with the core's rebuild.
  const g = C.geometry(savedState);
  const derivedDrift: Record<string, number> = {};
  let maxDerivedDrift: number | null = null;
  if (g) {
    const derived: Record<string, Pt> = {
      P: g.P, Q: g.Q, O: g.O, T: g.T, X: g.X, Y: g.Y, Z: g.Z,
    };
    for (const key of Object.keys(derived)) {
      const sv = maybePoint(state[key]);
      if (sv) {
        const d = round(C.dist(sv, derived[key]));
        derivedDrift[key] = d;
        maxDerivedDrift = maxDerivedDrift === null ? d : Math.max(maxDerivedDrift, d);
      }
    }
    const savedCircles: Record<string, Circle | null> = {
      circleA: maybeCircle(state.circleA),
      circleB: maybeCircle(state.circleB),
      circle: maybeCircle(state.circle),
    };
    const rebuilt: Record<string, Circle> = {
      circleA: g.circleA, circleB: g.circleB, circle: g.circle,
    };
    for (const key of Object.keys(rebuilt)) {
      const sv = savedCircles[key];
      if (sv) {
        const d = round(C.dist(sv.c, rebuilt[key].c));
        derivedDrift[`${key}Centre`] = d;
        derivedDrift[`${key}Radius`] = round(Math.abs(sv.r - rebuilt[key].r));
        maxDerivedDrift = Math.max(maxDerivedDrift ?? 0, d, derivedDrift[`${key}Radius`]);
      }
    }
  }
  const derivedMatchesSaved =
    maxDerivedDrift === null ? null : maxDerivedDrift < TOL;

  return {
    ...state,
    stateVersion,
    saved,
    explored: exploredSaved,
    defined: r.defined,
    valid: r.valid,
    points: r.points,
    cOnLineAB: r.cOnLineAB,
    distanceCToLineAB: r.distanceCToLineAB,
    cParameterAlongAB: r.cParameterAlongAB,
    cAlongAB: r.cAlongAB,
    describe: r.describe,
    ...(r.defined
      ? {
          P: r.P, Q: r.Q, O: r.O, T: r.T, X: r.X, Y: r.Y, Z: r.Z,
          circles: r.circles,
          lengths: r.lengths,
          checks: r.checks,
          theoremHolds: r.theoremHolds,
          tangentCase: r.tangentCase,
          residualOTminusOC: r.residualOTminusOC,
          residualOCminusOD: r.residualOCminusOD,
        }
      : {
          P: null, Q: null, O: null, T: null, X: null, Y: null, Z: null,
          circles: null, lengths: null, checks: null,
          theoremHolds: false, tangentCase: null,
          residualOTminusOC: null, residualOCminusOD: null,
        }),
    derivedDrift,
    maxDerivedDrift,
    derivedMatchesSaved,
    note:
      r.note +
      (derivedMatchesSaved === null
        ? ""
        : derivedMatchesSaved
          ? " The saved derived points and circles match the core's rebuild (max drift " +
            `${maxDerivedDrift}).`
          : " The saved derived values differ from the core's rebuild (max drift " +
            `${maxDerivedDrift}); trust the rebuilt reading above.`),
  };
}
