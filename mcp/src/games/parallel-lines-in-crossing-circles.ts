/*
 * run_game_logic actions and saved-position reader for Parallel Lines In
 * Crossing Circles.
 *
 * The real core is
 * parallel-lines-in-crossing-circles/parallel-lines-in-crossing-circles-core.js,
 * copied into src/generated/cores/ at build time; every number below is
 * measured by that core. Coordinates are the page's 640 x 436 board with y
 * downward. Two circles through P and Q carry the chords A-B and C-D: FixD()
 * and FixA() put the far end so QD is parallel to PA, and the other crossings
 * of those lines complete the chords. The page's claim is AB = CD. Dropping
 * perpendiculars from the circle centres E and F gives U, V, W and X, the
 * midpoints of AP, CQ, BP and DQ; they form a rectangle, so AB = 2*UW =
 * 2*VX = CD. This is an illustration with no win or loss.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { center: Pt; radius: number };
type Options = { mode: string; names: boolean; hint: boolean; statement: boolean };
type State = {
  P: Pt; Q: Pt; A: Pt; D: Pt; B: Pt; C: Pt;
  options: Options;
  moves: number;
  explored: boolean;
};
type Signed = {
  UW: number; UP: number; PW: number;
  VX: number; VQ: number; QX: number; CD: number;
};
type Rectangle = { uv: number; wx: number; uw: number; vx: number; rightAngleError: number };
type Geometry = {
  valid: boolean;
  reason: string | null;
  E?: Circle; F?: Circle;
  A?: Pt; B?: Pt; C?: Pt; D?: Pt; P?: Pt; Q?: Pt;
  U?: Pt; V?: Pt; W?: Pt; X?: Pt;
  ab?: number; cd?: number; chordError?: number; parallelError?: number; midError?: number;
  signed?: Signed; rectangle?: Rectangle;
};
type Core = {
  VIEW: { width: number; height: number };
  MIN_DIST: number; OTHER_DIST: number; GUARD_DIST: number; PARALLEL: number;
  HANDLES: string[]; MODES: string[]; SWITCHES: string[]; START: State;
  start(options?: Json): State;
  geometry(state: State): Geometry;
  describe(state: State): string;
  result(state: State): string | null;
  circlesOf(state: State): { E: Circle | null; F: Circle | null };
  fixOther(a: Pt, b: Pt, circle: Circle | null, old: Pt): Pt;
  fixD(state: State, circle: Circle | null): Pt;
  fixA(state: State, circle: Circle | null): Pt;
  parallelPoint(p: Pt, a: Pt, b: Pt): Pt;
  lineCircle(a: Pt, b: Pt, circle: Circle | null): [Pt, Pt] | null;
  other(crossings: [Pt, Pt] | null, reference: Pt): Pt | null;
  dist(p: Pt, q: Pt): number;
  dot(p: Pt, q: Pt): number;
};

const core = (): Core =>
  cores["parallel-lines-in-crossing-circles"].ParallelLinesInCrossingCirclesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number): number => (Number.isFinite(v) ? Number(v.toExponential(3)) : NaN);
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circle = (c: Circle | null | undefined): { center: Pt | null; radius: number } | null =>
  c ? { center: pt(c.center), radius: r6(c.radius) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const TOL = 1e-6;
const close = (a: number, b: number): boolean => Math.abs(a - b) < TOL * Math.max(1, Math.abs(a), Math.abs(b));

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
  let x: number, y: number;
  if (Array.isArray(v)) {
    if (v.length !== 2) throw new Error(`argument "${key}" must be [x, y] or { x, y }`);
    x = Number(v[0]); y = Number(v[1]);
  } else if (isPlain(v)) {
    x = Number(v.x); y = Number(v.y);
  } else {
    throw new Error(`argument "${key}" must be [x, y] or { x, y }, got ${JSON.stringify(v)}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A checkbox argument: the page's three switches are plain booleans. */
function flagArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") {
    throw new Error(`argument "${key}" must be true or false, got ${JSON.stringify(v)}`);
  }
  return v;
}

/**
 * A real core state. The four handles may be supplied as [x, y] or { x, y };
 * omitted handles keep the page's opening ones. The core then places the two
 * far ends with its own FixOther() step, unless saved B and C are given.
 */
function readState(C: Core, args: Json, where: string): State {
  if (!isPlain(args)) throw new Error(`${where} must be an object of handles and options`);
  // The page saves its switches inside `options`; a caller may also pass
  // them at the top level for convenience.
  if (args.options !== undefined && args.options !== null && !isPlain(args.options)) {
    throw new Error(`${where}.options must be an object of mode and switches`);
  }
  const opts: Json = isPlain(args.options) ? args.options : args;
  const rawMode = opts.mode === undefined || opts.mode === null ? "chord" : String(opts.mode);
  if (!C.MODES.includes(rawMode)) {
    throw new Error(`argument "mode" must be one of ${C.MODES.join(", ")}, got ${JSON.stringify(opts.mode)}`);
  }
  const s = C.start({
    mode: rawMode,
    names: flagArg(opts, "names", false),
    hint: flagArg(opts, "hint", false),
    statement: flagArg(opts, "statement", false),
  });
  s.P = pointArg(args, "P", s.P);
  s.Q = pointArg(args, "Q", s.Q);
  s.A = pointArg(args, "A", s.A);
  s.D = pointArg(args, "D", s.D);
  const cs = C.circlesOf(s);
  s.B = C.fixOther(s.A, s.P, cs.F, s.A);
  s.C = C.fixOther(s.D, s.Q, cs.E, s.D);
  if (args.B !== undefined && args.B !== null) s.B = pointArg(args, "B", s.B);
  if (args.C !== undefined && args.C !== null) s.C = pointArg(args, "C", s.C);
  const moves = args.moves === undefined || args.moves === null ? 0 : num(args, "moves");
  if (!Number.isInteger(moves) || moves < 0) {
    throw new Error(`argument "moves" must be a non-negative integer, got ${JSON.stringify(args.moves)}`);
  }
  s.moves = moves;
  s.explored = flagArg(args, "explored", false);
  return s;
}

/** A saved point may be absent, but if present it must be a finite point. */
function optionalPt(args: Json, key: string, fallback: Pt): Pt | null {
  if (args[key] === undefined || args[key] === null) return pt(fallback);
  return pt(pointArg(args, key, fallback));
}

/** The sine of the angle between PA and QD: zero exactly when the chords are parallel. */
function parallelResidual(C: Core, p: Pt, a: Pt, q: Pt, d: Pt): number {
  const u = { x: a.x - p.x, y: a.y - p.y };
  const v = { x: d.x - q.x, y: d.y - q.y };
  const scale = C.dist(p, a) * C.dist(q, d);
  return scale > 0 ? Math.abs(u.x * v.y - u.y * v.x) / scale : NaN;
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.geometry(s);
  const common = {
    valid: g.valid,
    reason: g.reason,
    board: { width: C.VIEW.width, height: C.VIEW.height },
    handles: { P: pt(s.P), Q: pt(s.Q), A: pt(s.A), D: pt(s.D) },
    options: { ...s.options },
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
    spoken: C.describe(s),
  };
  if (!g.valid || !g.E || !g.F || !g.A || !g.B || !g.C || !g.D ||
      !g.U || !g.V || !g.W || !g.X || !g.signed || !g.rectangle ||
      g.ab === undefined || g.cd === undefined || g.chordError === undefined ||
      g.parallelError === undefined || g.midError === undefined) {
    return { ...common, note: "The picture has collapsed; the core stops drawing when a defining distance is under " + C.MIN_DIST + " units." };
  }
  const sd = g.signed;
  const identities = {
    UW_minus_UP_plus_PW: { residual: sig(sd.UW - sd.UP - sd.PW), holds: close(sd.UW, sd.UP + sd.PW) },
    VX_minus_VQ_plus_QX: { residual: sig(sd.VX - sd.VQ - sd.QX), holds: close(sd.VX, sd.VQ + sd.QX) },
    UW_minus_VX: { residual: sig(sd.UW - sd.VX), holds: close(sd.UW, sd.VX) },
    AB_minus_twice_UW: { residual: sig(g.ab - 2 * sd.UW), holds: close(g.ab, 2 * sd.UW) },
    CD_minus_twice_VX: { residual: sig(g.cd - 2 * sd.VX), holds: close(g.cd, 2 * sd.VX) },
  };
  return {
    ...common,
    ends: { A: pt(g.A), B: pt(g.B), C: pt(g.C), D: pt(g.D) },
    circles: { E: circle(g.E), F: circle(g.F) },
    chords: {
      AB: r6(g.ab), CD: r6(g.cd),
      difference: sig(g.chordError),
      parallelError: sig(g.parallelError),
      equal: close(g.ab, g.cd) && g.parallelError < TOL,
    },
    feet: { U: pt(g.U), V: pt(g.V), W: pt(g.W), X: pt(g.X) },
    signed: {
      UW: r6(sd.UW), UP: r6(sd.UP), PW: r6(sd.PW),
      VX: r6(sd.VX), VQ: r6(sd.VQ), QX: r6(sd.QX), CD: r6(sd.CD),
    },
    midpoint: { worstFootError: sig(g.midError), areMidpoints: g.midError < TOL },
    rectangle: {
      UV: r6(g.rectangle.uv), WX: r6(g.rectangle.wx),
      UW: r6(g.rectangle.uw), VX: r6(g.rectangle.vx),
      rightAngleError: sig(g.rectangle.rightAngleError),
      isRectangle: close(g.rectangle.uv, g.rectangle.wx) &&
        close(g.rectangle.uw, g.rectangle.vx) && g.rectangle.rightAngleError < TOL,
    },
    identities,
  };
}

const THEOREM_NOTE =
  "Two circles through P and Q are cut by a line through P at A and B and by a parallel line through Q at C and D. The core measures both chords and the sine of the angle between them: AB = CD whenever the chords are parallel. Put another way, the feet of the perpendiculars from the two circle centres are the midpoints of AP, BP, CQ and DQ (Euclid III.3), so UW = half of AB and VX = half of CD; because U, V, X, W form a rectangle, UW = VX and the two chords match.";
const RECTANGLE_NOTE =
  "The four feet U, V, W, X sit on the two parallel chords, and the core measures them both as points and as signed distances along the first chord. Written with signs, UW = UP + PW along AB and VX = VQ + QX along CD even when P or Q lies outside the two feet. Since the perpendiculars from E and F are parallel and the chords are parallel, UVXW is a rectangle, so UW = VX; doubling either one gives the equal chords AB and CD. The worst midpoint error is the largest distance from a foot to the midpoint of its chord.";
const FIX_NOTE =
  "The core's FixD() walks 100 units from Q along the direction A-P (its GetParallelTo call), finds where that line meets the circle through D, P, Q and picks the far crossing; FixA() does the same from P along D-Q on the circle through A, P, Q. The action displaces D or A, measures the sine of the angle between PA and QD before and after, and re-measures the chords with the core. The original crossings are taken from the saved picture, as they are while the page is dragged.";
const OTHER_NOTE =
  "The applet's GeoSDoub.Other() returns the second crossing only when the first is within three drawing units of its reference point, and the first otherwise. Here the reference is Q, which lies on the circle through D, P, Q, so the line through Q hits Q first and the routine picks the other crossing, D. Move the reference off the first crossing and the routine keeps the first instead. For a very short chord the first crossing may be the far end of the chord itself, which is the quirk the page warns about: the claim is about proper chords.";
const POSITION_NOTE =
  "Track.state saves the core state itself: the four draggable points P, Q, A and D, the derived chord ends B and C, the mode and three checkbox switches, the move count and the explored flag. The core rebuilds both circles, the two parallel chords, the four perpendicular feet and their midpoints from those points, then measures AB, CD, the angle between them, the signed midpoint lengths and the rectangle sides.";

/** The position saved by the real page in porting/live-fixtures/. */
const SAVED_ARGS =
  '{"P":[323,174.4],"Q":[320,261.6],"A":[192,218],' +
  '"D":[403.7605254035857,233.72245108705093],' +
  '"B":[349.10281129653714,165.71234677458764],' +
  '"C":[246.6577141070488,286.0101043124631],' +
  '"options":{"mode":"chord","names":false,"hint":false,"statement":false},' +
  '"moves":1,"explored":true}';

export function actions(): GameActions {
  return {
    equal_chords: {
      describe:
        "Rebuild the two crossing circles and the parallel chords from four handles P, Q, A, D (each [x, y] or { x, y } in the page's 640 x 436 board; omit any for the page's opening position), with optional mode, names/hint/statement switches and saved B, C, moves, explored. The real core reports the circle centres, the chord lengths AB and CD, their difference, the sine of the angle between them and whether they are equal to within a millionth; a collapsed picture is reported instead of a false measurement.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        return { ...reading(C, s), note: THEOREM_NOTE };
      },
    },

    midpoint_rectangle: {
      describe:
        "From the same handles, drop the perpendiculars from the two circle centres to the chords and read the four feet U, V, W and X. The action reports the signed lengths along the chords (UW = UP + PW and VX = VQ + QX), the rectangle's opposite sides and right-angle residual, the worst distance from a foot to its chord's midpoint, and whether AB = 2*UW = 2*VX = CD. This is the midpoint argument behind the equal-chords claim.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const r = reading(C, s);
        return {
          valid: r.valid,
          reason: r.reason,
          handles: r.handles,
          ends: "ends" in r ? r.ends : null,
          circles: "circles" in r ? r.circles : null,
          feet: "feet" in r ? r.feet : null,
          signed: "signed" in r ? r.signed : null,
          midpoint: "midpoint" in r ? r.midpoint : null,
          rectangle: "rectangle" in r ? r.rectangle : null,
          identities: "identities" in r ? r.identities : null,
          chordHalfLengths: "chords" in r
            ? { halfAB: r6(r.chords.AB / 2), halfCD: r6(r.chords.CD / 2), UW: "signed" in r ? r.signed.UW : null, VX: "signed" in r ? r.signed.VX : null }
            : null,
          moves: s.moves,
          explored: s.explored,
          note: RECTANGLE_NOTE,
        };
      },
    },

    fix_parallelism: {
      describe:
        "Show how the applet keeps the two chords parallel. Starting from the saved picture, shift D by dx,dy (default 20,15) and A by -dx,-dy, measure the angle between PA and QD before and after, then call the core's real FixD() on the circle through D,P,Q and FixA() on the circle through A,P,Q. The action reports each repaired point and re-measures AB and CD, so the parallel and equal-chord residuals after the fix can be compared with the displaced ones.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const initial = reading(C, s);
        const circles = C.circlesOf(s);
        if (!initial.valid || !circles.F || !circles.E || !("chords" in initial)) {
          return { valid: false, reason: initial.reason, note: FIX_NOTE };
        }
        const dx = num(args, "dx", 20);
        const dy = num(args, "dy", 15);
        if (dx === 0 && dy === 0) throw new Error('"dx" and "dy" must not both be zero');
        const badD: Pt = { x: s.D.x + dx, y: s.D.y + dy };
        const badA: Pt = { x: s.A.x - dx, y: s.A.y - dy };
        const fixedD = C.fixD({ ...s, D: badD }, circles.F);
        const fixedA = C.fixA({ ...s, A: badA }, circles.E);
        if (!pt(fixedD) || !pt(fixedA)) {
          throw new Error("FixD or FixA could not place a finite point from this picture");
        }
        const afterD = reading(C, { ...s, D: fixedD });
        const afterA = reading(C, { ...s, A: fixedA });
        return {
          valid: true,
          shift: { dx: r6(dx), dy: r6(dy) },
          threshold: { chordTolerance: TOL },
          saved: {
            D: pt(s.D), A: pt(s.A),
            parallelResidual: sig(parallelResidual(C, s.P, s.A, s.Q, s.D)),
            AB: initial.chords.AB, CD: initial.chords.CD,
          },
          displaced_D: {
            point: pt(badD),
            parallelResidual: sig(parallelResidual(C, s.P, s.A, s.Q, badD)),
            distanceFromSavedD: r6(C.dist(badD, s.D)),
          },
          fixed_D: {
            point: pt(fixedD),
            parallelResidual: sig(parallelResidual(C, s.P, s.A, s.Q, fixedD)),
            movedBy: r6(C.dist(badD, fixedD)),
            repaired: parallelResidual(C, s.P, s.A, s.Q, fixedD) < TOL,
            chords: "chords" in afterD ? afterD.chords : null,
          },
          displaced_A: {
            point: pt(badA),
            parallelResidual: sig(parallelResidual(C, s.P, badA, s.Q, s.D)),
            distanceFromSavedA: r6(C.dist(badA, s.A)),
          },
          fixed_A: {
            point: pt(fixedA),
            parallelResidual: sig(parallelResidual(C, s.P, fixedA, s.Q, s.D)),
            movedBy: r6(C.dist(badA, fixedA)),
            repaired: parallelResidual(C, s.P, fixedA, s.Q, s.D) < TOL,
            chords: "chords" in afterA ? afterA.chords : null,
          },
          note: FIX_NOTE,
        };
      },
    },

    crossing_other_quirk: {
      describe:
        "Show the applet's Other() rule on a real line-circle intersection: draw the line from Q parallel to PA (100 units long, as GetParallelTo does), find its two crossings with the circle through D, P, Q, and report which one Other() keeps when its reference is Q and when the reference is moved clear of the first crossing. Distances to both references and the applet's three-unit switch are printed, together with its answer for a null intersection. No new geometry is invented — both crossings come from the core.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args, "argument");
        const circles = C.circlesOf(s);
        if (!circles.F) return { valid: false, reason: "no circle through D, P and Q", note: OTHER_NOTE };
        const far = C.parallelPoint(s.Q, s.A, s.P);
        const crossings = C.lineCircle(s.Q, far, circles.F);
        if (!crossings) return { valid: false, reason: "the line misses the circle", note: OTHER_NOTE };
        const nearRef = s.Q;
        const farRef: Pt = { x: crossings[0].x + 2 * C.OTHER_DIST, y: crossings[0].y };
        const nearChoice = C.other(crossings, nearRef);
        const farChoice = C.other(crossings, farRef);
        const indexOf = (p: Pt | null): number | null =>
          p && C.dist(p, crossings[0]) <= C.dist(p, crossings[1]) ? 0 : p ? 1 : null;
        return {
          valid: true,
          circleF: circle(circles.F),
          parallelLine: { from: pt(s.Q), to: pt(far), length: r6(C.dist(s.Q, far)) },
          switchDistance: C.OTHER_DIST,
          crossings: crossings.map((p, i) => ({
            index: i,
            point: pt(p),
            distanceFromQ: r6(C.dist(p, nearRef)),
            distanceFromFarReference: r6(C.dist(p, farRef)),
          })),
          reference_Q: {
            point: pt(nearRef),
            chosen: pt(nearChoice),
            chosenIndex: indexOf(nearChoice),
            distanceToFirst: r6(C.dist(nearRef, crossings[0])),
          },
          reference_away: {
            point: pt(farRef),
            chosen: pt(farChoice),
            chosenIndex: indexOf(farChoice),
            distanceToFirst: r6(C.dist(farRef, crossings[0])),
          },
          nullIntersectionGives: C.other(null, nearRef),
          switchedAwayFromQ: indexOf(nearChoice) !== indexOf(farChoice),
          note: OTHER_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Parallel Lines In Crossing Circles state version ${stateVersion}`);
  }
  const C = core();
  const s = readState(C, state, "saved state");
  return {
    stateVersion,
    // Exactly the fields the page saves with Track.state (its whole core state).
    P: pt(s.P), Q: pt(s.Q), A: pt(s.A), D: pt(s.D),
    B: optionalPt(state, "B", s.B), C: optionalPt(state, "C", s.C),
    options: { ...s.options },
    moves: s.moves,
    explored: s.explored,
    reading: {
      ...reading(C, s),
      note: POSITION_NOTE + " " + THEOREM_NOTE,
    },
  };
}
