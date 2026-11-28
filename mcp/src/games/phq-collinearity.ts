/*
 * run_game_logic actions and saved-position reader for Collinearity with the
 * Orthocenter (the Java applet PHQCollinearity).
 *
 * The real core is phq-collinearity/phq-collinearity-core.js, copied into
 * src/generated/cores/ at build time; every number below is measured by it.
 * Coordinates are the applet's 650 x 600 board units with y downward.
 *
 * A, B, C are the triangle's corners; M rides on AB and N rides on AC. The
 * circles with diameters BN and CM meet at P and Q. The core averages three
 * altitude intersections to place the orthocenter H. Since the altitude
 * through B is perpendicular to AC and the one through C is perpendicular to
 * AB, the power of H in both diameter circles is the same,
 * (H-B)·(H-N) = (H-C)·(H-M), and its size is the intersecting-chords product
 * BH·HH_b = CH·HH_c. Hence H, P and Q lie on the common radical axis. The
 * page's "acute triangle" condition is spurious whenever the circles cross;
 * when they miss, there is no line PQ to talk about. See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type Options = { names: boolean; premise: boolean; statement: boolean; hint: boolean };
type State = {
  A: Pt; B: Pt; C: Pt; tM: number; tN: number; M: Pt; N: Pt;
  opts: Options; moves: number; explored: boolean;
};
type Geometry = {
  A: Pt; B: Pt; C: Pt; M: Pt; N: Pt;
  Ha: Pt; Hb: Pt; Hc: Pt; H: Pt; P: Pt; Q: Pt;
  circleBN: Circle; circleCM: Circle; circle: Circle;
  hits: Pt[] | null; lines: unknown[]; opts: Options;
};
type Residuals = {
  powerBN: number; powerCM: number;
  chordsB: number; chordsC: number;
  powerGap: number; chordGap: number;
  points: Pt[] | null; collinearity: number; scale: number;
};
type PointMove =
  | { type: "point"; name: string; point: Pt }
  | { type: "option"; option: string; value: boolean }
  | { type: "reset" };
interface Core {
  WIDTH: number;
  HEIGHT: number;
  HANDLES: string[];
  OPTIONS: string[];
  START: { A: Pt; B: Pt; C: Pt };
  T: { M: number; N: number };
  start(options?: Json): State;
  compute(s: State): Geometry;
  residuals(s: State): Residuals;
  legalMoves(s: State): PointMove[];
  move(s: State, m: PointMove): State | null;
  result(s: State): string | null;
  projectParameter(p: Pt, a: Pt, b: Pt): number | null;
  circleFromDiameter(p: Pt, q: Pt): Circle;
  along(p: Pt, q: Pt, t: number): Pt;
  dot(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  dist(p: Pt, q: Pt): number;
}

const core = (): Core =>
  cores["phq-collinearity"].PhqCollinearityCore as unknown as Core;

const TOL = 1e-8; // residuals are divided by the picture's scale
const OPTION_KEYS = ["names", "premise", "statement", "hint"] as const;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const num = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const sig = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circleView = (c: Circle | null | undefined) =>
  c && Number.isFinite(c.r) ? { centre: pt(c.c), radius: num(c.r) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

/** A point as the page saves it ({ x, y }) or as a tutor argument ([x, y]). */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]);
    y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x);
    y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y`);
  }
  return { x, y };
}

function numArg(args: Json, key: string, fallback: number): number {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  const n = Number(v);
  if (!Number.isFinite(n)) throw new Error(`argument "${key}" must be a finite number`);
  return n;
}

/** The applet's four checkboxes, at the top level or nested under opts/options. */
function readOptions(args: Json): Options {
  const out: Options = { names: false, premise: false, statement: false, hint: false };
  const raw = args.opts !== undefined ? args.opts : args.options;
  if (raw === undefined || raw === null) return out;
  if (!isPlain(raw)) throw new Error('argument "opts" must be an object of booleans');
  for (const key of OPTION_KEYS) {
    const v = raw[key];
    if (v === undefined || v === null) continue;
    if (typeof v !== "boolean") throw new Error(`argument "opts.${key}" must be true or false`);
    out[key] = v;
  }
  return out;
}

/** A real core state; omitted handles, riders and flags use the opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and parameters");
  let s = C.start({
    A: pointArg(args, "A", C.START.A),
    B: pointArg(args, "B", C.START.B),
    C: pointArg(args, "C", C.START.C),
    tM: numArg(args, "tM", C.T.M),
    tN: numArg(args, "tN", C.T.N),
    opts: readOptions(args),
  });
  // A supplied M or N is projected onto its side, just as the page's drag does.
  if (args.M !== undefined && args.M !== null) {
    const t = C.projectParameter(pointArg(args, "M"), s.A, s.B);
    if (t === null || !Number.isFinite(t)) throw new Error('argument "M" cannot be projected onto AB');
    s = C.start({ A: s.A, B: s.B, C: s.C, tM: t, tN: s.tN, opts: s.opts });
  }
  if (args.N !== undefined && args.N !== null) {
    const t = C.projectParameter(pointArg(args, "N"), s.A, s.C);
    if (t === null || !Number.isFinite(t)) throw new Error('argument "N" cannot be projected onto AC');
    s = C.start({ A: s.A, B: s.B, C: s.C, tM: s.tM, tN: t, opts: s.opts });
  }
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

function analysis(C: Core, s: State): { g: Geometry; r: Residuals } {
  return { g: C.compute(s), r: C.residuals(s) };
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State, a = analysis(C, s)) {
  const { g, r } = a;
  const exact = r.points ? r.points.map(pt) : [];
  const real = exact.length === 2 && exact[0] !== null && exact[1] !== null &&
    Number.isFinite(r.collinearity) && C.dist(r.points![0], r.points![1]) > 1e-9;
  const drawn = Number.isFinite(g.P.x) && Number.isFinite(g.P.y) &&
    Number.isFinite(g.Q.x) && Number.isFinite(g.Q.y) && C.dist(g.P, g.Q) > 1e-9;
  return {
    board: { width: C.WIDTH, height: C.HEIGHT },
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    riders: { M: pt(s.M), N: pt(s.N), tM: r6(s.tM), tN: r6(s.tN) },
    circles: { BN: circleView(g.circleBN), CM: circleView(g.circleCM) },
    orthocenter: pt(g.H),
    crossings: {
      P: pt(g.P), Q: pt(g.Q), exact,
      drawn, real, hitCount: g.hits ? g.hits.length : 0,
    },
    residuals: {
      collinearity: sig(r.collinearity),
      powerGap: sig(r.powerGap),
      chordGap: sig(r.chordGap),
      scale: num(r.scale),
    },
    tolerance: TOL,
    collinear: real && r.collinearity < TOL,
    powersEqual: r.powerGap < TOL,
    chordsEqual: r.chordGap < TOL,
    options: s.opts,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

/** Signs of the corner dot products: the page's acute condition, measured. */
function shape(C: Core, s: State) {
  const dotAt = {
    A: C.dot(C.sub(s.B, s.A), C.sub(s.C, s.A)),
    B: C.dot(C.sub(s.A, s.B), C.sub(s.C, s.B)),
    C: C.dot(C.sub(s.A, s.C), C.sub(s.B, s.C)),
  };
  const obtuseAt = Object.entries(dotAt).filter(([, v]) => v < 0).map(([k]) => k);
  const rightAt = Object.entries(dotAt).filter(([, v]) => v === 0).map(([k]) => k);
  return {
    dotProducts: { A: num(dotAt.A), B: num(dotAt.B), C: num(dotAt.C) },
    acute: obtuseAt.length === 0 && rightAt.length === 0,
    obtuseAt, rightAt,
  };
}

/** The signed power of a point in a circle, measured from the core's circle. */
function power(C: Core, p: Pt, c: Circle): number {
  const d = C.dist(p, c.c);
  return d * d - c.r * c.r;
}

const SAVED_ARGS =
  '{"A":[156,100],"B":[108,409],"C":[541,409],"tM":0.4,"tN":0.5}';
const OBTUSE_ARGS =
  '{"A":[325,300],"B":[108,409],"C":[541,409],"tM":0.4,"tN":0.5}';

const COLLINEARITY_NOTE =
  "The circles with diameters BN and CM cross at P and Q; H is the triangle's orthocenter. collinearity is the core's exact distance from H to the line through its two exact circle crossings, divided by the picture's scale, and is far below tolerance whenever the circles really cross. H has the same power in both circles because the altitudes through B and C are perpendicular to AC and AB, so H lies on the radical axis that contains P and Q. If the circles miss, or the applet's own intersection routine returns the same centre twice, there is no drawn line PQ to test and the page hides the false crossing.";
const POWERS_NOTE =
  "The altitude feet Hb and Hc lie on the circle with diameter BC, so the intersecting-chords theorem gives BH×HH_b = CH×HH_c; the signed powers (H-B)·(H-N) and (H-C)·(H-M) equal them in size, and do not depend on where N and M ride on their sides. A third diameter circle from A to any point D of BC has the same power at H, making H the radical centre. Both crossings have zero power in every circle, which is why P, Q and H are collinear. Signed powers can be negative when H is inside a circle; the chord products are distances and so positive.";
const ACUTE_NOTE =
  "The page says the triangle need not be acute whenever the circles cross. acute here tests the signs of the three corner dot products: a negative one means an obtuse angle there. The obtuse example still has two real crossings and H still lies on PQ, so the acute condition is spurious. In pictures where the circles do not meet there is no line PQ at all, which the page leaves unspoken.";
const DRAG_NOTE =
  "The move comes from the core's own legalMoves and move, the same path the page's pointer and keyboard drags take. Dragging M or N projects it back onto its side and stores the new fraction; that fraction is not clamped, so pushing the rider past an end is a harmless quirk of the Java applet and the invariant still holds. Moves also set the explored flag, which is how this demonstration is recorded as done.";

export function actions(): GameActions {
  return {
    pqh_collinearity: {
      describe:
        "For triangle corners A, B, C on the 650 x 600 board (each [x, y] or { x, y }, y downward), with riders M on AB and N on AC given by parameters tM/tN or by their points, run the real core and report the two diameter circles, their crossings P and Q, the orthocenter H and the distance from H to PQ divided by the board's scale. Omitted corners use the opening picture; two real crossings are needed for the collinearity verdict, and the booleans names/premise/statement/hint set the applet's checkboxes.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: COLLINEARITY_NOTE };
      },
    },

    equal_powers_and_chords: {
      describe:
        "For the same triangle and riders, measure the core's signed powers of H in the circles on BN and CM, the intersecting-chords products BH×HH_b and CH×HH_c, and the powers of P and Q in both circles; also build a third diameter circle from A to a point D on BC (tD in [0, 1], default 0.5) and measure the power of H in it. Equal powers and a zero chord gap confirm the radical axis and the chord identity behind the collinearity; arguments and fallbacks are as in pqh_collinearity.",
      args: `${SAVED_ARGS.slice(0, -1)},"tD":0.5}`,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const tD = numArg(args, "tD", 0.5);
        if (tD < 0 || tD > 1) throw new Error('argument "tD" must lie in [0, 1] to put D on BC');
        const { g, r } = analysis(C, s);
        const D = C.along(s.B, s.C, tD);
        const third = C.circleFromDiameter(s.A, D);
        const powerThird = C.dot(C.sub(g.H, s.A), C.sub(g.H, D));
        const thirdGap = Math.abs(powerThird - r.powerBN) / (r.scale * r.scale);
        const atCrossing = (p: Pt) => ({
          BN: sig(power(C, p, g.circleBN)),
          CM: sig(power(C, p, g.circleCM)),
        });
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          riders: { M: pt(s.M), N: pt(s.N), tM: r6(s.tM), tN: r6(s.tN) },
          orthocenter: pt(g.H),
          thirdCircle: { from: "A", to: pt(D), tD: r6(tD), ...circleView(third) },
          powers: {
            signedBN: num(r.powerBN),
            signedCM: num(r.powerCM),
            gap: sig(r.powerGap),
            equal: r.powerGap < TOL,
            signedThird: num(powerThird),
            thirdGap: sig(thirdGap),
            thirdEqual: thirdGap < TOL,
          },
          chords: {
            BH_times_HHb: num(r.chordsB),
            CH_times_HHc: num(r.chordsC),
            gap: sig(r.chordGap),
            equal: r.chordGap < TOL,
            matchesPowerSize:
              Math.abs(r.chordsB + r.powerBN) / (r.scale * r.scale) < TOL &&
              Math.abs(r.chordsC + r.powerCM) / (r.scale * r.scale) < TOL,
          },
          crossingPowers: { P: atCrossing(g.P), Q: atCrossing(g.Q) },
          radicalAxis:
            r.powerGap < TOL && r.chordGap < TOL && thirdGap < TOL &&
            Math.abs(power(C, g.P, g.circleBN)) / (r.scale * r.scale) < TOL &&
            Math.abs(power(C, g.Q, g.circleCM)) / (r.scale * r.scale) < TOL,
          tolerance: TOL,
          collinearity: sig(r.collinearity),
          scale: num(r.scale),
          note: POWERS_NOTE,
        };
      },
    },

    obtuse_and_crossings: {
      describe:
        "Check the page's disputed 'acute triangle' condition: classify A, B, C by the signs of the three corner dot products, then see whether the two diameter circles really cross and whether H stays on PQ. The example has an obtuse angle at A and two real crossings, so the acute condition is spurious; when the circles miss, the report says there is no line PQ to test. Arguments and fallbacks are as in pqh_collinearity.",
      args: OBTUSE_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const rd = reading(C, s);
        return {
          triangle: rd.triangle,
          shape: shape(C, s),
          crossings: rd.crossings,
          orthocenter: rd.orthocenter,
          collinearity: rd.residuals.collinearity,
          collinear: rd.collinear,
          tolerance: rd.tolerance,
          acuteConditionNeeded: !rd.crossings.real || !rd.collinear,
          note: !rd.crossings.real
            ? `${ACUTE_NOTE} Here the circles do not give two distinct crossings, so there is no line PQ to measure.`
            : `${ACUTE_NOTE} Here the crossings are real and the scaled residual is ${rd.residuals.collinearity}.`,
        };
      },
    },

    drag_rider: {
      describe:
        "Starting from the opening picture, or any A, B, C, tM and tN you give, drag one of the five handles A, B, C, M or N to target [x, y] through the core's own legal move, then re-measure the powers, chord products and collinearity. Dragging a rider past its end keeps its stored fraction unclamped, an applet quirk, yet the invariant survives; an unknown handle or a non-finite target is rejected.",
      args: '{"handle":"M","to":[50,420]}',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const handle = args.handle === undefined || args.handle === null ? "M" : String(args.handle);
        if (!C.HANDLES.includes(handle)) {
          throw new Error(`argument "handle" must be one of ${C.HANDLES.join(", ")}, got ${JSON.stringify(args.handle)}`);
        }
        const to = pointArg(args, "to");
        const move = C.legalMoves(s).find((m) => m.type === "point" && m.name === handle);
        if (!move || move.type !== "point") {
          throw new Error(`the core offers no point move for handle ${handle}`);
        }
        const next = C.move(s, { type: "point", name: move.name, point: to });
        if (!next) throw new Error(`the core refused dragging ${handle} to ${JSON.stringify(to)}`);
        return {
          handle,
          target: pt(to),
          before: {
            riders: { M: pt(s.M), N: pt(s.N), tM: r6(s.tM), tN: r6(s.tN) },
            moves: s.moves, explored: s.explored,
          },
          after: reading(C, next),
          note: DRAG_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported PHQ Collinearity state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("saved PHQ Collinearity position must be an object");
  const C = core();
  const s = readState(C, state);
  const rd = reading(C, s);
  const optionalPoint = (v: unknown): Pt | null => {
    try { return pt(pointArg({ point: v }, "point")); } catch { return null; }
  };
  const savedM = optionalPoint(state.M);
  const savedN = optionalPoint(state.N);
  const gap = (a: Pt | null, b: Pt | null): number | null =>
    a && b ? sig(C.dist(a, b)) : null;
  return {
    stateVersion,
    // The fields the page's Track.state call saved.
    triangle: rd.triangle,
    tM: r6(s.tM), tN: r6(s.tN),
    riders: { M: savedM, N: savedN },
    options: s.opts,
    moves: s.moves,
    explored: s.explored,
    result: rd.result,
    // The core's reading of the same position.
    reading: rd,
    savedVsCore: {
      M: gap(savedM, rd.riders.M),
      N: gap(savedN, rd.riders.N),
    },
    note:
      "Track.state saves the three corners, the two rider fractions, the derived riders M and N, the four checkbox flags, the move count and the explored flag. " +
      "The core rebuilds M and N from the corners and fractions, rebuilds the altitude feet and the two diameter circles, and measures the powers and the distance from H to PQ; savedVsCore shows how close the saved riders are to the rebuilt ones. " +
      COLLINEARITY_NOTE + " " + POWERS_NOTE,
  };
}
