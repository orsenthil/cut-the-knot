/*
 * run_game_logic actions and saved-position reader for Three Tangents,
 * Three Secants (TTTS), Bogomolny's applet.
 *
 * The real core is ttts/ttts-core.js, copied into src/generated/cores/ at
 * build time; every number below is computed by it. Coordinates are board
 * units of the page's 400 x 300 SVG, with y down.
 *
 * PQ is a diameter of a circle. C is outside it and the two tangents from C
 * touch the circle at A and B. The tangent at Q meets PA, PB and PC at A',
 * B' and C', and the surprise is that C' is the midpoint of A'B'. The proof
 * the page gives inverts in the circle centred at P with radius PQ: Q stays
 * put, A maps to A' and B to B' (PA·PA' = PQ²), and the circle centred at C
 * through A — orthogonal to the given circle because CA is a tangent — inverts
 * to the circle centred at C' through A' and B', which forces C' to be the
 * midpoint. The core also reproduces the applet's failure modes: C inside the
 * circle collapses the picture, and a secant parallel to the tangent at Q
 * parks A' and C' at the sentinel (P.x, -10000) while B' is left unguarded.
 *
 * This is an illustration, so there is no win or loss. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Options = { names: boolean; hint: boolean; statement: boolean };
type State = {
  width: number; height: number;
  P: Pt; Q: Pt; C: Pt;
  options: Options; explored: boolean;
};
type Computed = {
  ok: boolean; centre: Pt; radius: number; L: Pt;
  A: Pt; B: Pt; Ap: Pt; Bp: Pt; Cp: Pt;
};
type Circle = { c: Pt; r: number };
type Core = {
  VIEW: { width: number; height: number };
  OPTION_NAMES: string[];
  EPS: number;
  start(options?: { width?: number; height?: number; options?: Partial<Options> }): State;
  movePoint(s: State, name: string, p: Pt): State;
  setOption(s: State, name: string, value: boolean): State;
  compute(s: State): Computed;
  describe(s: State): string;
  position(s: State, g?: Computed): Json;
  result(s: State): null;
  dist(p: Pt, q: Pt): number;
  sqDist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  finite(p: Pt | null | undefined): boolean;
  clampPoint(p: Pt): Pt;
  invert(inv: Circle, p: Pt): Pt;
  invertCircle(inv: Circle, circle: Circle): Circle | null;
  initialOptions(): Options;
};

const core = (): Core => cores["ttts"].TttsCore as unknown as Core;

const NO_GAME =
  "This is an illustration, not a game, so there is no win or loss; the tracker records exploration once the picture has been handled.";

const round = (v: number, digits = 6): number =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : NaN;
const sig = (v: number | null | undefined): number | null =>
  v === null || v === undefined || !Number.isFinite(v) ? null : Number(v.toExponential(3));
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x), y: round(p.y) } : null;

/** One coordinate: a finite number (or numeric string), never null/boolean. */
function coord(raw: unknown, label: string): number {
  if (raw === null || raw === undefined || typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n)) {
    throw new Error(`${label} needs finite numeric coordinates, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** A point as [x, y] or {x, y}; falls back when an action omits it. */
function readPoint(raw: unknown, label: string, fallback: Pt): Pt {
  if (raw === undefined || raw === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`${label} must be [x, y] or { x, y }`);
    x = coord(raw[0], label); y = coord(raw[1], label);
  } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Json;
    x = coord(o.x, label); y = coord(o.y, label);
  } else {
    throw new Error(`${label} must be [x, y] or { x, y }, got ${JSON.stringify(raw)}`);
  }
  return { x, y };
}

/** A saved point, which must be there: the page always saves P, Q and C. */
function readSavedPoint(raw: unknown, label: string): Pt {
  if (raw === undefined || raw === null) {
    throw new Error(`saved ${label} is missing: a TTTS position must carry P, Q and C`);
  }
  return readPoint(raw, `saved ${label}`, { x: 0, y: 0 });
}

function readPositive(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean") throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

/** The page's three checkboxes; unknown or non-boolean settings are refused. */
function readOptions(C: Core, raw: unknown, label: string): Partial<Options> {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`${label} must be an object setting names, hint and/or statement`);
  }
  const o = raw as Json;
  const out: Partial<Options> = {};
  for (const key of Object.keys(o)) {
    if (!C.OPTION_NAMES.includes(key)) {
      throw new Error(`${label} has unknown option "${key}"; only names, hint and statement can be set`);
    }
    const v = o[key];
    if (typeof v !== "boolean") {
      throw new Error(`${label} option "${key}" must be true or false, got ${JSON.stringify(v)}`);
    }
    out[key as keyof Options] = v;
  }
  return out;
}

/**
 * Start at the applet's opening picture and drag the handles that are given,
 * through the core's own movePoint: P slides horizontally, Q vertically and
 * C is free, with every point clamped to the board as on the page.
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with P, Q and C points and optional width, height and options');
  }
  const width = readPositive(args.width, 'argument "width"', C.VIEW.width);
  const height = readPositive(args.height, 'argument "height"', C.VIEW.height);
  let s = C.start({ width, height, options: readOptions(C, args.options, 'argument "options"') });
  for (const name of ["P", "Q", "C"] as const) {
    const v = args[name];
    if (v !== undefined && v !== null) s = C.movePoint(s, name, readPoint(v, `argument "${name}"`, s[name]));
  }
  return s;
}

type Reading = ReturnType<typeof reading>;

/** One compute() call, shaped for the model, with the midpoint check. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  // As on the page: a crossing is drawn only when the tangents exist and the
  // point is finite and not the applet's (P.x, -10000) sentinel.
  const sentinel = (p: Pt): boolean => C.finite(p) && Math.abs(p.y + 10000) <= 1;
  const shown = (p: Pt): boolean => g.ok && C.finite(p) && !sentinel(p);
  const allShown = shown(g.Ap) && shown(g.Bp) && shown(g.Cp);
  const left = allShown ? C.dist(g.Ap, g.Cp) : null;
  const right = allShown ? C.dist(g.Cp, g.Bp) : null;
  const mid = shown(g.Ap) && shown(g.Bp) ? C.midpoint(g.Ap, g.Bp) : null;
  const power = C.sqDist(g.centre, s.C) - g.radius * g.radius;
  const halvesHold =
    left !== null && right !== null
      ? Math.abs(left - right) <= 1e-6 * Math.max(1, left, right, C.dist(g.Ap, g.Bp))
      : null;
  const crossing = (p: Pt) => ({ point: pt(p), shown: shown(p), sentinel: sentinel(p) });
  return {
    board: { width: s.width, height: s.height },
    handles: { P: pt(s.P), Q: pt(s.Q), C: pt(s.C) },
    options: { ...s.options },
    explored: s.explored,
    ok: g.ok,
    powerOfC: round(power),
    cOutsideCircle: power > C.EPS,
    circle: {
      centre: pt(g.centre),
      radius: round(g.radius),
      diameterPQ: round(C.dist(s.P, s.Q)),
    },
    tangentAtQ: { from: pt(s.Q), through: pt(g.L) },
    touchpoints: {
      A: pt(g.A),
      B: pt(g.B),
      CA: g.ok ? round(C.dist(s.C, g.A)) : null,
      CB: g.ok ? round(C.dist(s.C, g.B)) : null,
      radiusToA: g.ok ? round(C.dist(g.centre, g.A)) : null,
      radiusToB: g.ok ? round(C.dist(g.centre, g.B)) : null,
    },
    primed: { Ap: crossing(g.Ap), Bp: crossing(g.Bp), Cp: crossing(g.Cp) },
    halves: {
      ApCp: left !== null ? round(left) : null,
      CpBp: right !== null ? round(right) : null,
      difference: left !== null && right !== null ? sig(left - right) : null,
      holds: halvesHold,
    },
    midpointOfApBp: pt(mid),
    cpToMidpoint:
      mid !== null && shown(g.Cp) ? round(C.dist(g.Cp, mid)) : null,
    describe: C.describe(s),
    result: C.result(s),
  };
}

function pictureNote(r: Reading): string {
  if (!r.ok) {
    return (
      `C = (${r.handles.C!.x}, ${r.handles.C!.y}) has power ${r.powerOfC}, so it is inside (or on) the circle ` +
      `and the two tangents from C do not exist; the applet collapses A, B and the crossings onto C. ` +
      NO_GAME
    );
  }
  if (r.halves.holds === null) {
    return (
      "One of the secants from P runs parallel to the tangent at Q, so a crossing is at the sentinel or missing " +
      `and the halves cannot be measured: ${r.describe} ` + NO_GAME
    );
  }
  return (
    `The core measures A'C' = ${r.halves.ApCp} and C'B' = ${r.halves.CpBp} (difference ${r.halves.difference}), ` +
    `and C' sits ${r.cpToMidpoint} from the midpoint of A'B' at (${r.midpointOfApBp!.x}, ${r.midpointOfApBp!.y}): ` +
    "C' is the midpoint. The page's status sentence is: " + r.describe + " " + NO_GAME
  );
}

/** Pfiefer's inversion steps, measured with the core's own invert functions. */
function inversionProof(C: Core, s: State, r: Reading) {
  const g = C.compute(s);
  if (!g.ok || r.halves.holds === null) {
    throw new Error(
      "The inversion proof needs the two tangents from C and all three crossings drawn: " + r.describe +
      " Move C outside the circle and off a secant parallel to the tangent at Q.",
    );
  }
  const inv: Circle = { c: s.P, r: C.dist(s.P, s.Q) };
  const pq2 = C.sqDist(s.P, s.Q);
  const sends = (from: Pt, to: Pt) => {
    const image = C.invert(inv, from);
    const along = C.dist(s.P, from);
    const alongImage = C.dist(s.P, to);
    const product = along * alongImage;
    return {
      from: pt(from),
      image: pt(image),
      errorToTarget: round(C.dist(image, to)),
      distanceFromP: round(along),
      targetDistanceFromP: round(alongImage),
      product: round(product),
      productMinusPQsquared: sig(product - pq2),
      relativeResidual: sig((product - pq2) / pq2),
    };
  };
  const imageCircle = C.invertCircle(inv, { c: s.C, r: C.dist(s.C, g.A) });
  if (!imageCircle) {
    throw new Error("The circle centred at C through A passes through the centre of inversion, so this picture has no inverted circle to check.");
  }
  const ca2 = C.sqDist(s.C, g.A);
  const orthogonalSum = g.radius * g.radius + ca2;
  return {
    inversion: {
      centre: pt(s.P),
      radiusPQ: round(inv.r),
      radiusSquaredPQ: round(pq2),
    },
    sends: {
      QtoQ: sends(s.Q, s.Q),
      AtoAp: sends(g.A, g.Ap),
      BtoBp: sends(g.B, g.Bp),
    },
    orthogonalCircles: {
      centreDistanceSquared: round(C.sqDist(g.centre, s.C)),
      radiusSquaredPlusCA2: round(orthogonalSum),
      residual: sig(C.sqDist(g.centre, s.C) - orthogonalSum),
      imageCentre: pt(imageCircle.c),
      imageRadius: round(imageCircle.r),
      imageCentreToCp: round(C.dist(imageCircle.c, g.Cp)),
      imageRadiusMinusCpAp: sig(imageCircle.r - C.dist(g.Cp, g.Ap)),
      imageRadiusMinusCpBp: sig(imageCircle.r - C.dist(g.Cp, g.Bp)),
    },
    halves: r.halves,
    describe: r.describe,
    note:
      "Inversion in P with radius PQ fixes Q, sends A to A' and B to B' because PA·PA' = PB·PB' = PQ², " +
      "and sends the circle centred at C through A to the circle centred at C' through A' and B'. " +
      `The image centre is ${round(C.dist(imageCircle.c, g.Cp))} from C' and its radius matches C'A' to ` +
      `${sig(imageCircle.r - C.dist(g.Cp, g.Ap))}, so C' is the only point on the tangent through both A' and B' ` +
      "that is equidistant from them: C' is the midpoint of A'B'. " + NO_GAME,
  };
}

export function actions(): GameActions {
  return {
    picture: {
      describe:
        "Build the TTTS picture on the page's 400 x 300 board (width/height may be overridden, and options may set names, hint and statement): PQ is a diameter, A and B are where the two tangents from C touch the circle, and A', B', C' are where PA, PB and PC meet the tangent at Q. It reports the centre, radius, touchpoints, each primed crossing's status, the halves A'C' and C'B' with their difference, the midpoint of A'B' and how far C' is from it, plus the core's status sentence; P slides horizontally and Q vertically as on the page (omitted handles keep the opening picture), points are clamped to the board, and C inside the circle is reported with ok false rather than refused.",
      args: '{"P":[133,150],"Q":[267,150],"C":[231,55]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        return { ...r, options: r.options, note: pictureNote(r) };
      },
    },

    inversion_proof: {
      describe:
        "Check Richard Pfiefer's inversion proof with the core's own inversion in P with radius PQ: Q stays put, A and B map to A' and B' with PA·PA' = PB·PB' = PQ² (residuals reported), and the circle centred at C through A, orthogonal to the given circle, inverts to the circle centred at C' through A' and B'. It refuses with a clear error unless the tangents exist and all three crossings are drawn, and it echoes the equal-halves check A'C' = C'B'.",
      args: '{"P":[133,150],"Q":[267,150],"C":[231,55]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        return inversionProof(C, s, reading(C, s));
      },
    },

    edge_case: {
      describe:
        "Diagnose the broken pictures: report the power of C, whether C is outside the circle, whether the two tangents from C exist, the status of each primed crossing (shown, parked at the parallel sentinel, or missing), and the page's status sentence. Use it when C is inside the circle or a secant from P runs parallel to the tangent at Q; this illustration has no win or loss.",
      args: '{"C":[200,150]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const diagnosis = !r.ok
          ? `The tangents from C do not exist (power of C is ${r.powerOfC}), so the applet's catch block puts A, B and the crossings at C; move C outside the circle.`
          : r.halves.holds === null
            ? `The tangents exist, but a secant from P is parallel to the tangent at Q, so a crossing is at the sentinel or missing: ${r.describe}`
            : `Ordinary picture: the tangents exist and all three crossings are drawn, with A'C' = ${r.halves.ApCp} and C'B' = ${r.halves.CpBp}.`;
        return {
          board: r.board,
          handles: r.handles,
          ok: r.ok,
          powerOfC: r.powerOfC,
          cOutsideCircle: r.cOutsideCircle,
          circle: r.circle,
          primed: r.primed,
          halves: r.halves,
          describe: r.describe,
          result: r.result,
          diagnosis,
          note: NO_GAME,
        };
      },
    },
  };
}

/** Echo the saved handles, then recompute the picture from them with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Three Tangents, Three Secants state version ${stateVersion}`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Three Tangents, Three Secants position must be an object carrying P, Q and C");
  }
  const C = core();
  const width = readPositive(state.width, 'saved "width"', C.VIEW.width);
  const height = readPositive(state.height, 'saved "height"', C.VIEW.height);
  const s: State = {
    width,
    height,
    P: readSavedPoint(state.P, "P"),
    Q: readSavedPoint(state.Q, "Q"),
    C: readSavedPoint(state.C, "C"),
    options: { ...C.initialOptions(), ...readOptions(C, state.options, 'saved "options"') },
    explored: state.explored === undefined ? false : Boolean(state.explored),
  };
  const r = reading(C, s);
  const saved = {
    width, height,
    P: pt(s.P), Q: pt(s.Q), C: pt(s.C),
    options: { ...s.options },
    explored: s.explored,
  };
  return {
    ...state,
    stateVersion,
    saved,
    valid: true,
    board: r.board,
    handles: r.handles,
    options: r.options,
    explored: r.explored,
    ok: r.ok,
    powerOfC: r.powerOfC,
    cOutsideCircle: r.cOutsideCircle,
    circle: r.circle,
    tangentAtQ: r.tangentAtQ,
    touchpoints: r.touchpoints,
    primed: r.primed,
    halves: r.halves,
    midpointOfApBp: r.midpointOfApBp,
    cpToMidpoint: r.cpToMidpoint,
    describe: r.describe,
    result: r.result,
    note:
      "Track.state saved the handles P, Q and C with the board size, options and the derived points; " +
      "the real core rebuilds the centre, touchpoints A and B and the crossings A', B', C' from P, Q and C alone. " +
      pictureNote(r),
  };
}
