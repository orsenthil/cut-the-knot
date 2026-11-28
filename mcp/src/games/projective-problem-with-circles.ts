/*
 * run_game_logic actions and saved-position reader for Projective Problem with Circles.
 *
 * The real core is projective-problem-with-circles/projective-problem-with-circles-core.js,
 * copied into src/generated/cores/ at build time. P glides on a circle with a
 * chord MN; laying off BM = MP and CN = NP and drawing two half-angle lines at
 * B and C gives an isosceles triangle ABC. The page's three claims are that
 * 2*angle(MAN) + angle(MPN) = 180 degrees, that the apex A stays on a circle
 * through M and N whose centre Q is an arc midpoint of MN (and lies on AP),
 * and that AP bisects angle(MPN). Every number below is measured by that core,
 * including its averaged circumradius and its |determinant| < 1 parallel cut-off.
 * See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { c: Pt; r: number };
type State = {
  dy: number;
  angle: number;
  moves: number;
  explored: boolean;
  showNames: boolean;
  premise: boolean;
  statement: boolean;
  hint: boolean;
  move?: string;
};
type Base = { O: Pt; R: number; M: Pt; N: Pt; P: Pt };
type Geometry = {
  O: Pt; R: number; M: Pt; N: Pt; P: Pt; B: Pt; C: Pt; A: Pt; Q: Pt; Mb: Pt; Mc: Pt;
  pm: number; pn: number; half: number; side: number; mpn: number;
  man: number; apex: number; baseB: number; baseC: number;
  bigCircle: Circle; circumcircle: Circle; circleAP: Circle;
  circleM: Circle; circleN: Circle;
  arcs: unknown[]; baseLine: { a: Pt; b: Pt };
};
type Core = {
  VIEW: { width: number; height: number };
  DY_MIN: number;
  DY_MAX: number;
  DY0: number;
  ANGLE0: number;
  OPTIONS: string[];
  MIN_SEGMENT: number;
  start(options?: Json): State;
  reset(state?: State): State;
  base(dy: number, angle: number): Base;
  geometry(state: State): Geometry | null;
  describe(state: State): string;
  result(state: State): string | null;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  moveP(state: State, target: Pt): State | null;
  setDy(state: State, value: number): State | null;
  setAngle(state: State, value: number): State | null;
  toggle(state: State, key: string): State | null;
  angle(a: Pt, b: Pt, c: Pt): number;
  degrees(r: number): number;
  dist(a: Pt, b: Pt): number;
  midpoint(a: Pt, b: Pt): Pt;
  finite(p: unknown): boolean;
};

const core = (): Core =>
  cores["projective-problem-with-circles"].ProjectiveProblemWithCirclesCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const val = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const deg = (v: number): number | null => (Number.isFinite(v) ? r6((v * 180) / Math.PI) : null);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const circ = (c: Circle | null | undefined): { c: { x: number; y: number } | null; r: number | null } | null =>
  c ? { c: pt(c.c), r: val(c.r) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const near = (a: number, b: number, tol = 1e-6): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) < tol;
const TOL = 1e-6;

/** Distance from p to the infinite line through a and b, in board units. */
function distanceToLine(K: Core, p: Pt, a: Pt, b: Pt): number {
  const len = K.dist(a, b);
  if (!len) return NaN;
  const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
  return Math.abs(cross) / len;
}

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback?: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback) return { ...fallback };
    throw new Error(`missing required argument "${key}"`);
  }
  let x: number;
  let y: number;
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
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A finite number argument; booleans are rejected. */
function numArg(args: Json, key: string, fallback?: number): number {
  const v = args[key];
  if (v === undefined || v === null) {
    if (fallback !== undefined) return fallback;
    throw new Error(`missing required argument "${key}"`);
  }
  const n = Number(v);
  if (typeof v === "boolean" || !Number.isFinite(n)) {
    throw new Error(`argument "${key}" must be a finite number, got ${JSON.stringify(v)}`);
  }
  return n;
}

/** A finite board angle: angleDeg (degrees) wins over angle (radians). */
function angleArg(args: Json, fallback: number): number {
  if (args.angleDeg === undefined || args.angleDeg === null) return numArg(args, "angle", fallback);
  return (numArg(args, "angleDeg") * Math.PI) / 180;
}

/** A real core state: the applet's slider at dy and P at the given angle. */
function picture(K: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of angles and options");
  const dy = numArg(args, "dy", K.DY0);
  const s = K.start({
    dy,
    angle: angleArg(args, K.ANGLE0),
    showNames: args.showNames !== false,
    premise: args.premise === true,
    statement: args.statement === true,
    hint: args.hint === true,
  });
  s.moves = Math.trunc(numArg(args, "moves", 0));
  s.explored = args.explored === true;
  return s;
}

/** Everything the actions and position() say about one non-degenerate picture. */
function reading(K: Core, s: State, g: Geometry) {
  const qOnCircle = K.dist(g.O, g.Q);
  const qOnAp = distanceToLine(K, g.Q, g.A, g.P);
  const bisectLeft = K.angle(g.P, g.M, g.A);
  const bisectRight = K.angle(g.P, g.A, g.N);
  const aOnAmn = K.dist(g.circumcircle.c, g.A);
  const halfTurn = 2 * g.man + g.mpn - Math.PI;
  const claims = {
    copiedLegs: near(g.pm, K.dist(g.M, g.B)) && near(g.pn, K.dist(g.N, g.C)),
    isosceles: near(K.dist(g.A, g.B), K.dist(g.A, g.C))
      && near(g.baseB, g.half) && near(g.baseC, g.half),
    halfTurnAngle: near(halfTurn, 0, 1e-7),
    apexOnCircleMN: near(aOnAmn, g.circumcircle.r),
    qOnPCircle: near(qOnCircle, g.R),
    qOnAP: qOnAp < TOL,
    apBisectsMPN: near(bisectLeft, bisectRight) && near(bisectLeft + bisectRight, g.mpn),
  };
  return {
    dy: s.dy,
    angleRad: r6(s.angle),
    angleDeg: deg(s.angle),
    points: {
      O: pt(g.O), M: pt(g.M), N: pt(g.N), P: pt(g.P), B: pt(g.B), C: pt(g.C),
      A: pt(g.A), Q: pt(g.Q), Mb: pt(g.Mb), Mc: pt(g.Mc),
    },
    circles: {
      p: { c: pt(g.O), r: r6(g.R) },
      abc: circ(g.bigCircle),
      amn: circ(g.circumcircle),
      ap: circ(g.circleAP),
    },
    anglesDeg: {
      MPN: deg(g.mpn), MAN: deg(g.man), half: deg(g.half),
      apexBAC: deg(g.apex), baseABC: deg(g.baseB), baseACB: deg(g.baseC),
      MPA: deg(bisectLeft), APN: deg(bisectRight),
    },
    lengths: { MP: r6(g.pm), NP: r6(g.pn), MB: r6(K.dist(g.M, g.B)), NC: r6(K.dist(g.N, g.C)), AB: r6(K.dist(g.A, g.B)), AC: r6(K.dist(g.A, g.C)) },
    errors: {
      halfTurnRadians: sig(halfTurn),
      aOffCircleMN: sig(aOnAmn - g.circumcircle.r),
      qOffPCircle: sig(qOnCircle - g.R),
      qDistanceFromAP: sig(qOnAp),
      bisectorGap: sig(bisectLeft - bisectRight),
    },
    claims,
    tolerance: TOL,
    allClaimsHold: Object.values(claims).every(Boolean),
    options: {
      showNames: s.showNames, premise: s.premise, statement: s.statement, hint: s.hint,
    },
    moves: s.moves,
    explored: s.explored,
    result: K.result(s),
    status: K.describe(s),
  };
}

/** A short report when the picture is degenerate (P too close to M or N). */
function degenerate(K: Core, s: State) {
  const b = K.base(s.dy, s.angle);
  return {
    dy: s.dy,
    angleRad: r6(s.angle),
    angleDeg: deg(s.angle),
    degenerate: true,
    P: pt(b.P),
    M: pt(b.M),
    N: pt(b.N),
    pm: r6(K.dist(b.P, b.M)),
    pn: r6(K.dist(b.P, b.N)),
    minSegment: K.MIN_SEGMENT,
    result: K.result(s),
    status: K.describe(s),
  };
}

const SAVED_ARGS = '{"dy":0,"angle":0.5080314816086291}';

const HALF_TURN_NOTE =
  "The core lays off MB = MP and NC = NP on the chord MN and draws through B and C lines making half of angle MPN with the base; their crossing is A. ABC is isosceles with both base angles half of MPN, and the measured halfTurnRadians is 2*angle(MAN) + angle(MPN) - pi, which the page claims is always 0. The core keeps the applet's averaged circumradius and its |determinant| < 1 parallel cut-off, so the circle and bisector claims are compared with a small tolerance.";
const CIRCLE_NOTE =
  "apexOnCircleMN, qOnPCircle, qOnAP and apBisectsMPN check the page's second claim: as P moves on its circle, A stays on a circle through M and N whose centre Q is the arc midpoint of MN on A's side, Q lies on both P's circle and the line AP, and AP bisects angle MPN. Degenerate pictures (P within one unit of M or N) are skipped and reported, as the applet's Compute stops updating there.";

export function actions(): GameActions {
  return {
    measure_picture: {
      describe:
        "Rebuild one picture with the real core: dy is the chord's slider offset (an integer from -60 to 65, default 0), and P sits at angle in radians (or angleDeg in degrees, default 30). Measure angle MPN and angle MAN, check the isosceles triangle ABC, the half-turn relation 2*MAN + MPN = 180 degrees, and the four circle-and-bisector claims about Q and AP, reporting the core's own errors. A picture with P too close to M or N is reported as degenerate instead of drawing a broken triangle.",
      args: SAVED_ARGS,
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        const g = K.geometry(s);
        return {
          ...(g ? reading(K, s, g) : degenerate(K, s)),
          note: `${HALF_TURN_NOTE} ${CIRCLE_NOTE}`,
        };
      },
    },

    sweep_p: {
      describe:
        "Keep the chord fixed at dy and sample P at `samples` equally spaced angles round the whole circle (default 12, from 3 to 360), re-measuring each picture with the core. Report the worst half-turn, isosceles, Q-on-AP and bisector errors and how many positions satisfy every claim; mid-interval samples avoid the degenerate endpoints where P lands on M or N. This demonstrates the page's claim over a full turn rather than at one saved position.",
      args: '{"dy":0,"samples":12}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const dy = numArg(args, "dy", K.DY0);
        const samples = Math.trunc(numArg(args, "samples", 12));
        if (samples < 3 || samples > 360) {
          throw new Error(`argument "samples" must be an integer from 3 to 360, got ${samples}`);
        }
        let held = 0;
        let worstHalfTurn = 0;
        let worstIsosceles = 0;
        let worstQOnAP = 0;
        let worstBisector = 0;
        const skipped: number[] = [];
        const angleDeg: number[] = [];
        for (let i = 0; i < samples; i++) {
          const a = ((i + 0.5) * 2 * Math.PI) / samples;
          const s = K.start({ dy, angle: a });
          const g = K.geometry(s);
          if (!g) {
            skipped.push(r6((a * 180) / Math.PI));
            continue;
          }
          const r = reading(K, s, g);
          const halfTurn = Math.abs(2 * g.man + g.mpn - Math.PI);
          const isosceles = Math.max(
            Math.abs(K.dist(g.A, g.B) - K.dist(g.A, g.C)),
            Math.abs(g.baseB - g.half),
            Math.abs(g.baseC - g.half),
          );
          const qOnAP = distanceToLine(K, g.Q, g.A, g.P);
          const bisector = Math.abs(K.angle(g.P, g.M, g.A) - K.angle(g.P, g.A, g.N));
          worstHalfTurn = Math.max(worstHalfTurn, halfTurn);
          worstIsosceles = Math.max(worstIsosceles, isosceles);
          worstQOnAP = Math.max(worstQOnAP, qOnAP);
          worstBisector = Math.max(worstBisector, bisector);
          if (r.allClaimsHold) held++;
          angleDeg.push(r6((a * 180) / Math.PI));
        }
        return {
          dy: K.start({ dy }).dy,
          samples,
          angleDeg,
          held,
          skipped,
          drawn: samples - skipped.length,
          worst: {
            halfTurnRadians: sig(worstHalfTurn),
            isoscelesError: sig(worstIsosceles),
            qDistanceFromAP: sig(worstQOnAP),
            bisectorGapRadians: sig(worstBisector),
          },
          tolerance: TOL,
          allHold: held === samples - skipped.length,
          note: `${HALF_TURN_NOTE} ${CIRCLE_NOTE}`,
        };
      },
    },

    drag_p: {
      describe:
        "Start from the picture at dy and angle (or angleDeg) and drag P to the board point dragTo as [x, y] or { x, y } with the core's own circle glider, which snaps it onto the circle and marks the play explored. Report the angle before and after, Q and the circle through A, M and N in both pictures, and whether Q and that circle's radius changed while P moved. Crossing the chord sends A to the other arc and flips Q to the other arc midpoint; staying on one arc keeps Q fixed. The page records this as a finished exploration, not a win.",
      args: '{"dy":0,"angle":0.5235987755982988,"dragTo":[312.5,100]}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const K = core();
        const before = picture(K, args);
        const target = pointArg(args, "dragTo");
        const after = K.moveP(before, target);
        if (!after) throw new Error("the core refused the drag of P");
        const gb = K.geometry(before);
        const ga = K.geometry(after);
        const beforeView = gb ? reading(K, before, gb) : degenerate(K, before);
        const afterView = ga ? reading(K, after, ga) : degenerate(K, after);
        const qStayed = !!(gb && ga && K.dist(gb.Q, ga.Q) < TOL);
        const circleStayed = !!(gb && ga
          && near(gb.circumcircle.r, ga.circumcircle.r)
          && K.dist(gb.circumcircle.c, ga.circumcircle.c) < TOL);
        return {
          target: pt(target),
          before: { angleDeg: deg(before.angle), P: pt(gb ? gb.P : K.base(before.dy, before.angle).P), Q: pt(gb ? gb.Q : null), amn: circ(gb?.circumcircle) },
          after: { angleDeg: deg(after.angle), P: pt(ga ? ga.P : K.base(after.dy, after.angle).P), Q: pt(ga ? ga.Q : null), amn: circ(ga?.circumcircle) },
          qStayedFixed: qStayed,
          circleAMNStayedFixed: circleStayed,
          moves: after.moves,
          explored: after.explored,
          result: K.result(after),
          status: K.describe(after),
          note: `${CIRCLE_NOTE} A pointer drag here snaps straight to the circle rather than keeping the applet's grab offset; the core's moveP does the same snap.`,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Projective Problem with Circles state version ${stateVersion}`);
  }
  if (!isPlain(state)) throw new Error("a Projective Problem with Circles position must be an object");
  const K = core();
  const dy = numArg(state, "dy", K.DY0);
  const angle = numArg(state, "angle", K.ANGLE0);
  const savedOptions = state.options;
  if (savedOptions !== undefined && savedOptions !== null && !isPlain(savedOptions)) {
    throw new Error('saved "options" must be an object');
  }
  const o = (savedOptions ?? {}) as Json;
  const s = K.start({
    dy,
    angle,
    showNames: typeof o.showNames === "boolean" ? o.showNames : true,
    premise: o.premise === true,
    statement: o.statement === true,
    hint: o.hint === true,
  });

  // The page saves only { dy, angle, degenerate: true } when the picture fails.
  if (state.degenerate === true || K.geometry(s) === null) {
    return {
      stateVersion,
      ...degenerate(K, s),
      note: "The page saves dy and angle alone when the core's geometry is undefined, and the core reports the same degenerate picture: P is within one unit of M or N, so no triangle is drawn.",
    };
  }

  const g = K.geometry(s) as Geometry;
  const readingNow = reading(K, s, g);

  // The derived copies the page drew, compared with the core's own rebuild.
  const comparePoints = ["O", "M", "N", "P", "B", "C", "A", "Q", "Mb", "Mc"] as const;
  const savedPoints: Record<string, { x: number; y: number } | null> = {};
  let worstPointError = 0;
  if (isPlain(state.points)) {
    for (const key of comparePoints) {
      const v = state.points[key];
      if (!isPlain(v)) continue;
      const saved = pointArg(state.points, key);
      savedPoints[key] = pt(saved);
      if (K.finite(g[key])) worstPointError = Math.max(worstPointError, K.dist(saved, g[key]));
    }
  }
  const compareCircles = ["p", "abc", "amn", "ap"] as const;
  const coreCircles: Record<string, Circle> = {
    p: { c: g.O, r: g.R }, abc: g.bigCircle, amn: g.circumcircle, ap: g.circleAP,
  };
  const savedCircles: Record<string, { c: { x: number; y: number } | null; r: number | null } | null> = {};
  let worstCircleError = 0;
  if (isPlain(state.circles)) {
    for (const key of compareCircles) {
      const v = state.circles[key];
      if (!isPlain(v) || !isPlain(v.c)) continue;
      const c = pointArg(v, "c");
      const r = numArg(v, "r");
      savedCircles[key] = { c: pt(c), r: val(r) };
      worstCircleError = Math.max(worstCircleError, K.dist(c, coreCircles[key].c), Math.abs(r - coreCircles[key].r));
    }
  }
  const savedAngles: Record<string, number | null> = {};
  let worstAngleError = 0;
  if (isPlain(state.angles)) {
    const coreAngles: Record<string, number> = { MPN: g.mpn, MAN: g.man, half: g.half };
    for (const key of Object.keys(coreAngles)) {
      const v = state.angles[key];
      if (v === undefined || v === null) continue;
      const a = numArg(state.angles, key);
      savedAngles[key] = r6(a);
      worstAngleError = Math.max(worstAngleError, Math.abs(a - coreAngles[key]));
    }
  }

  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    dy: s.dy,
    angle: r6(s.angle),
    angleDeg: deg(s.angle),
    options: {
      showNames: s.showNames, premise: s.premise, statement: s.statement, hint: s.hint,
    },
    savedPoints,
    savedCircles,
    savedAngles,
    savedVsCore: {
      worstPointError: sig(worstPointError),
      worstCircleError: sig(worstCircleError),
      worstAngleError: sig(worstAngleError),
      agreesWithCore: worstPointError < TOL && worstCircleError < TOL && worstAngleError < TOL,
    },
    reading: {
      ...readingNow,
      note:
        "Track.state saves the slider offset dy, P's angle, the four option flags and the points, circles and angles the page drew. The core rebuilds the whole construction from dy and angle alone and re-measures the isosceles triangle, the half-turn angle relation, the circle through A, M and N, Q on P's circle and AP, and the bisector; savedVsCore compares the page's copies with that rebuild.",
    },
  };
}
