/*
 * run_game_logic actions and saved-position reader for Parallel Chords 2.
 *
 * The real core is parallel-chords-2/parallel-chords-2-core.js, copied into
 * src/generated/cores/ at build time. A triangle A B C is fixed and a fourth
 * point D moves; the circle through B, C and D cuts the lines AB and AC a
 * second time at P and Q. Because B, C, Q and P are concyclic, the direction
 * of PQ depends only on the triangle, not on D. The core solves the circle
 * intersections exactly for the maths and separately reproduces the applet's
 * pixel-scale drawing quirks (a |det| < 1 intersection test, IntersectX versus
 * IntersectY, the one-pixel Other() choice and the < 1px stale-chord guard).
 * Every number below is measured by that core. See _shared.ts for the shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Chord = { a: Pt | null; b: Pt | null; nan: boolean; stale: boolean };
type Circle = { x: number; y: number; r: number };
type State = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  showNames: boolean;
  history: Chord[];
  last: Chord | null;
  explored: boolean;
  moves: number;
};
type Geometry = {
  circle: Circle;
  hitsAB: Pt[] | null;
  hitsAC: Pt[] | null;
  P: Pt;
  Q: Pt;
  chord: Chord;
  gap: number;
  sides: { name: string; a: Pt; b: Pt }[];
};
type Residuals = {
  center: Pt | null;
  radius: number;
  P: Pt | null;
  Q: Pt | null;
  chord: Pt | null;
  tangent: Pt | null;
  parallel: number;
  angle: number;
};
type Core = {
  WIDTH: number;
  HEIGHT: number;
  MIN_X: number;
  MIN_Y: number;
  MAX_X: number;
  MAX_Y: number;
  HANDLES: string[];
  MAX_LINES: number;
  PARALLEL_EPS: number;
  NAMES_DEFAULT: boolean;
  start(options?: Json): State;
  compute(s: State): Geometry;
  geometry(s: State): Geometry;
  legalMoves(s: State): Json[];
  move(s: State, m: Json): State | null;
  result(s: State): string | null;
  residuals(s: State): Residuals;
  circumcenter(a: Pt, b: Pt, c: Pt): Pt;
  circumcenterExact(a: Pt, b: Pt, c: Pt): Pt | null;
  getCircle(d: Pt, b: Pt, c: Pt): Circle;
  circleLine(circle: Circle, a: Pt, b: Pt): Pt[] | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  secondExact(a: Pt, u: Pt, O: Pt | null, r: number): Pt | null;
  other(hits: Pt[] | null, known: Pt): Pt | null;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  cyclicResidual(s: State, M: Pt, N: Pt): number;
  clampPoint(p: Pt): Pt | null;
  initialTriangle(): { A: Pt; B: Pt; C: Pt };
  finite(p: Pt | null | undefined): boolean;
  dist(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  sub(p: Pt, q: Pt): Pt;
  add(p: Pt, q: Pt): Pt;
};

const core = (): Core => cores["parallel-chords-2"].ParallelChords2Core as unknown as Core;

/* The core keeps full precision; only what the tutor sees is rounded. */
const TOLERANCE = 1e-8;
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const sig = (v: number | null | undefined): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toExponential(3)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);

const dot = (p: Pt, q: Pt): number => p.x * q.x + p.y * q.y;
const len2 = (p: Pt): number => p.x * p.x + p.y * p.y;
const angleDeg = (v: Pt | null): number | null =>
  v && Number.isFinite(v.x) && Number.isFinite(v.y) && len2(v) > 0
    ? r6((Math.atan2(v.y, v.x) * 180) / Math.PI)
    : null;
/** Difference of unoriented line directions, always in [0, 90] degrees. */
const directionGapDeg = (a: Pt | null, b: Pt | null): number | null => {
  const x = angleDeg(a), y = angleDeg(b);
  if (x === null || y === null) return null;
  let d = Math.abs(x - y) % 180;
  if (d > 90) d = 180 - d;
  return r6(d);
};
/** The applet's relative test AB·AM − AC·AN, null for an unusable point. */
const power = (C: Core, s: State, M: Pt | null, N: Pt | null): number | null =>
  M && N && C.finite(M) && C.finite(N) ? C.cyclicResidual(s, M, N) : null;
/** |sin| of the angle between two directions, or Infinity if one is missing. */
const sineBetween = (C: Core, a: Pt | null, b: Pt | null): number =>
  a && b && len2(a) > 0 && len2(b) > 0
    ? Math.abs(C.cross(a, b)) / Math.sqrt(len2(a) * len2(b))
    : Infinity;
const chordView = (ch: Chord | null): { a: Pt | null; b: Pt | null; nan: boolean; stale: boolean } =>
  ch ? { a: pt(ch.a), b: pt(ch.b), nan: ch.nan, stale: ch.stale } : { a: null, b: null, nan: true, stale: true };

const HANDLES: (keyof Pick<State, "A" | "B" | "C" | "D">)[] = ["A", "B", "C", "D"];

const SAVED_ARGS =
  '{"A":[228,100],"B":[138.39745962155612,249.99999999999997],' +
  '"C":[311.60254037844385,250.00000000000006],"D":[225,350],"showNames":true}';

const PQ_NOTE =
  "Circle (D,B,C) meets AB again at P and AC again at Q. Since B, C, Q and P lie on one circle, angle(QP,AB) = angle(QC,CB) = angle(AC,CB), which depends only on the triangle and not on D. The core reports the exact intersections, the chord direction in degrees and the |sin| mismatch with the tangent to the circumcircle of ABC at A, plus the mismatch with the angle at C; both are at round-off level. The drawn P, Q, their pixel gap and the stale flag are the applet's separate, approximate picture.";
const POWER_NOTE =
  "Writing P = A + t(B−A) and Q = A + u(C−A), the concyclicity of B, C, Q and P is the directed power identity AB·AP = AC·AQ, that is t|AB|² = u|AC|²; the sign of t or u says on which side of A the point lies. The core measures the relative mismatch on a sweep of D positions: the two products match within each circle, while their common value changes from circle to circle even though the chord direction does not. Values are in squared board units; the drawn gap is reported too, because a stale chord is hidden by the page.";
const TANGENT_NOTE =
  "The tangent to the circumcircle of ABC at A makes the same angle with AB as PQ does, namely the angle at C, so every chord is parallel to that tangent. The converse is the same power test in another guise: for M on AB and N on AC, MN ∥ PQ exactly when B, C, N, M are cyclic, which is AB·AM = AC·AN in directed lengths. The core constructs M and N both ways from the exact chord direction and measures the parallel and power residuals for each.";
const STALE_NOTE =
  "Compute() returns early when P and Q are less than one board pixel apart, keeping the previous P, Q and chord: that is why a chord can vanish when D crosses the circumcircle of ABC. The core finds that circle exactly, moves D to the point opposite A on it so P and Q collapse to A, and reports the pixel gap, the stale flag and the chord the move keeps. Moving D on a triangle vertex, by contrast, clears the whole trail before drawing the fresh chord.";

/** A point argument as { x, y } or [x, y], with finite coordinates. */
function pointArg(args: Json, key: string, fallback: Pt): Pt {
  const v = args[key];
  if (v === undefined || v === null) return { ...fallback };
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
    throw new Error(`argument "${key}" needs finite numeric x and y, got ${JSON.stringify(v)}`);
  }
  return { x, y };
}

/** A real core state; omitted points keep the page's opening picture. */
function readState(C: Core, args: Json): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of points and options");
  const opening = C.start({});
  const options: Json = {};
  for (const name of HANDLES) options[name] = pointArg(args, name, opening[name]);
  if (args.showNames !== undefined && args.showNames !== null && typeof args.showNames !== "boolean") {
    throw new Error(`argument "showNames" must be a boolean, got ${JSON.stringify(args.showNames)}`);
  }
  if (typeof args.showNames === "boolean") options.showNames = args.showNames;
  return C.start(options);
}

/** An optional list of D positions for a sweep, validated through the core. */
function dSweep(C: Core, args: Json, fallback: Pt[]): Pt[] {
  const v = args.Ds;
  if (v === undefined || v === null) return fallback;
  if (!Array.isArray(v)) throw new Error('argument "Ds" must be an array of [x, y] or { x, y } points');
  return v.map((item, i) => pointArg({ [`Ds[${i}]`]: item }, `Ds[${i}]`, fallback[0]));
}

/** Everything the actions and position() say about one picture. */
function reading(C: Core, s: State) {
  const g = C.compute(s);
  const r = C.residuals(s);
  const p = power(C, s, r.P, r.Q);
  return {
    points: Object.fromEntries(HANDLES.map((name) => [name, pt(s[name])])),
    showNames: s.showNames,
    circle: {
      drawnCenter: pt(g.circle),
      drawnRadius: r6(g.circle.r),
      exactCenter: pt(r.center),
      exactRadius: r6(r.radius),
    },
    exact: {
      P: pt(r.P),
      Q: pt(r.Q),
      chordVector: pt(r.chord),
      chordDirectionDegrees: angleDeg(r.chord),
      tangentDirection: pt(r.tangent),
      tangentDirectionDegrees: angleDeg(r.tangent),
      directionGapDegrees: directionGapDeg(r.chord, r.tangent),
      parallelSine: sig(r.parallel),
      angleAtSideGap: sig(r.angle),
      powerResidual: sig(p),
    },
    drawn: {
      P: pt(g.P),
      Q: pt(g.Q),
      gapPixels: r6(g.gap),
      chord: chordView(g.chord),
      chordDirectionDegrees: g.chord.a && g.chord.b
        ? angleDeg(C.sub(g.chord.b, g.chord.a))
        : null,
    },
    claims: {
      parallelToTangent: Number.isFinite(r.parallel) && r.parallel < TOLERANCE,
      sameAngleAtSide: Number.isFinite(r.angle) && r.angle < TOLERANCE,
      powerOfAHolds: p !== null && p < TOLERANCE,
      chordIsDrawable: !g.chord.nan && !g.chord.stale,
    },
    tolerance: TOLERANCE,
    moves: s.moves,
    explored: s.explored,
    result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    pq_direction: {
      describe:
        "Measure the chord PQ that the circle through B, C and D cuts from the sides AB and AC, given the four handles as {x, y} or [x, y] (default: the page's opening picture). The exact chord direction is compared with the tangent to the circumcircle of ABC at A and with the angle at C; a |sin| residual and an angle residual under 1e-8 confirm that every position of D gives a chord in the same direction. The drawn P, Q, their pixel gap and the stale flag are reported separately, since the applet's one-pixel cut-offs can hide a chord.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        return { ...reading(C, s), note: PQ_NOTE };
      },
    },

    power_of_a: {
      describe:
        "Check the directed power-of-A identity AB·AP = AC·AQ on a sweep of D positions, using the four handles as {x, y} or [x, y] (default: the page's opening picture) and an optional array Ds of other D positions. For each circle through B, C and D the core reports t|AB|² and u|AC|² from the exact second intersections P and Q, their relative mismatch, the chord length and the applet's drawn pixel gap. The two products match within each circle; their common value changes from circle to circle while the chord direction stays the same. A residual under 1e-8 confirms the identity.",
      args: '{"A":[228,100],"B":[138.39745962155612,249.99999999999997],"C":[311.60254037844385,250.00000000000006],"Ds":[[225,350],[225,120],[100,300],[360,300]]}',
      run: (args) => {
        const C = core();
        const s0 = readState(C, args);
        const fallback = [
          s0.D,
          { x: C.WIDTH / 2, y: 120 },
          { x: 100, y: 300 },
          { x: 360, y: 300 },
        ];
        const Ds = dSweep(C, args, fallback);
        const dAB = C.sub(s0.B, s0.A);
        const dAC = C.sub(s0.C, s0.A);
        const nAB = len2(dAB), nAC = len2(dAC);
        const rows = Ds.map((D) => {
          const s = C.start({ A: s0.A, B: s0.B, C: s0.C, D, showNames: s0.showNames });
          const g = C.compute(s);
          const r = C.residuals(s);
          const t = r.P ? dot(C.sub(r.P, s.A), dAB) / nAB : NaN;
          const u = r.Q ? dot(C.sub(r.Q, s.A), dAC) / nAC : NaN;
          const residual = power(C, s, r.P, r.Q);
          return {
            D: pt(D),
            exactP: pt(r.P),
            exactQ: pt(r.Q),
            directedT: sig(t),
            directedU: sig(u),
            AB_times_AP: r6(t * nAB),
            AC_times_AQ: r6(u * nAC),
            powerResidual: sig(residual),
            chordLength: r.P && r.Q ? r6(C.dist(r.P, r.Q)) : null,
            drawnGapPixels: r6(g.gap),
            stale: g.chord.stale,
          };
        });
        const residuals = rows.map((row) => row.powerResidual ?? Infinity);
        return {
          rows,
          maxPowerResidual: sig(Math.max(...residuals)),
          identityHoldsEverywhere: residuals.every((v) => Number.isFinite(v) && v < TOLERANCE),
          tolerance: TOLERANCE,
          note: POWER_NOTE,
        };
      },
    },

    tangent_and_converse: {
      describe:
        "Measure the tangent-at-A relation and test the converse: for M on AB and N on AC, MN parallel to PQ is equivalent to B, C, N, M being cyclic, which is AB·AM = AC·AN. The four handles default to the page's opening picture and the optional fraction t (default 0.6) places M; the core solves N both from the parallel condition and from the equal-power condition, then measures each residual. Also reports the tangent direction and its |sin| mismatch with PQ; a residual under 1e-8 confirms both directions of the claim.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const t = args.t === undefined || args.t === null ? 0.6 : Number(args.t);
        if (!Number.isFinite(t) || t <= 0 || t >= 1) {
          throw new Error(`argument "t" must be a number strictly between 0 and 1, got ${JSON.stringify(args.t)}`);
        }
        const r = C.residuals(s);
        const chord = r.chord;
        const dAB = C.sub(s.B, s.A);
        const dAC = C.sub(s.C, s.A);
        const nAB = len2(dAB), nAC = len2(dAC);
        const crossAB = chord ? C.cross(dAB, chord) : 0;
        const crossAC = chord ? C.cross(dAC, chord) : 0;
        if (!chord || Math.abs(crossAB) < 1e-10 || Math.abs(crossAC) < 1e-10 || !nAB || !nAC) {
          throw new Error("the triangle or the chord is degenerate; no converse construction is possible");
        }
        const M: Pt = { x: s.A.x + t * dAB.x, y: s.A.y + t * dAB.y };
        const uParallel = (t * crossAB) / crossAC;
        const uPower = (t * nAB) / nAC;
        const onAC = (u: number): Pt => ({ x: s.A.x + u * dAC.x, y: s.A.y + u * dAC.y });
        const Nparallel = onAC(uParallel);
        const Npower = onAC(uPower);
        const parallelResidual = (N: Pt): number => sineBetween(C, C.sub(N, M), chord);
        const parallelFromPower = parallelResidual(Npower);
        const powerFromParallel = power(C, s, M, Nparallel);
        const powerFromPower = power(C, s, M, Npower);
        return {
          ...reading(C, s),
          tangentAtA: {
            direction: pt(r.tangent),
            directionDegrees: angleDeg(r.tangent),
            parallelSine: sig(r.parallel),
          },
          converse: {
            fractionT: r6(t),
            M: pt(M),
            fromParallel: {
              N: pt(Nparallel),
              fractionU: sig(uParallel),
              parallelSine: sig(parallelResidual(Nparallel)),
              powerResidual: sig(powerFromParallel),
              cyclic: powerFromParallel !== null && powerFromParallel < TOLERANCE,
            },
            fromEqualPower: {
              N: pt(Npower),
              fractionU: sig(uPower),
              powerResidual: sig(powerFromPower),
              parallelSine: sig(parallelFromPower),
              parallel: parallelFromPower < TOLERANCE,
            },
          },
          bothDirectionsHold:
            parallelFromPower < TOLERANCE &&
            powerFromParallel !== null && powerFromParallel < TOLERANCE &&
            powerFromPower !== null && powerFromPower < TOLERANCE,
          tolerance: TOLERANCE,
          note: TANGENT_NOTE,
        };
      },
    },

    stale_chord_quirk: {
      describe:
        "Show the applet's one-pixel stale-chord quirk with the real core: a PQ shorter than PARALLEL_EPS board pixels keeps the previous chord instead of drawing the new one. The four handles default to the page's opening picture; moving D onto the circumcircle of ABC (the point opposite A) makes P and Q collapse to A. Sample D positions with the optional Ds array, and compare the chord and trail before and after that move. The pixel gap, stale flag, kept chord and resulting 'done' status are measured, not invented.",
      args: SAVED_ARGS,
      run: (args) => {
        const C = core();
        const s0 = readState(C, args);
        const O = C.circumcenterExact(s0.A, s0.B, s0.C);
        if (!C.finite(O)) throw new Error("A, B and C are collinear; there is no circumcircle to put D on");
        const antipode: Pt = { x: 2 * (O as Pt).x - s0.A.x, y: 2 * (O as Pt).y - s0.A.y };
        const fallback = [
          s0.D,
          antipode,
          { x: antipode.x + 0.5, y: antipode.y },
          { x: antipode.x + 20, y: antipode.y },
        ];
        const Ds = dSweep(C, args, fallback);
        const samples = Ds.map((D) => {
          const s = C.start({ A: s0.A, B: s0.B, C: s0.C, D, showNames: s0.showNames });
          const g = C.compute(s);
          return {
            D: pt(D),
            gapPixels: r6(g.gap),
            stale: g.chord.stale,
            nan: g.chord.nan,
            drawnP: pt(g.P),
            drawnQ: pt(g.Q),
          };
        });
        const before = C.start({ A: s0.A, B: s0.B, C: s0.C, D: s0.D, showNames: s0.showNames });
        const after = C.move(before, { type: "point", name: "D", point: antipode });
        if (!after) throw new Error("the core refused the move of D onto the circumcircle");
        const beforeGap = C.compute(before).gap;
        const afterGap = C.compute(after).gap;
        return {
          thresholdPixels: C.PARALLEL_EPS,
          samples,
          collapse: {
            D: pt(antipode),
            beforeGapPixels: r6(beforeGap),
            beforeChord: chordView(before.last),
            beforeTrail: before.history.length,
            afterGapPixels: r6(afterGap),
            afterChord: chordView(C.compute(after).chord),
            afterKeptChord: chordView(after.last),
            afterTrail: after.history.length,
            keptPreviousChord: JSON.stringify(chordView(after.last)) === JSON.stringify(chordView(before.last)),
            moves: after.moves,
            explored: after.explored,
            result: C.result(after),
          },
          note: STALE_NOTE,
        };
      },
    },
  };
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Parallel Chords 2 state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("missing saved Parallel Chords 2 state");
  const C = core();
  const opening = C.start({});
  const options: Json = {};
  for (const name of HANDLES) options[name] = pointArg(state, name, opening[name]);
  if (state.showNames !== undefined && state.showNames !== null && typeof state.showNames !== "boolean") {
    throw new Error(`saved "showNames" must be a boolean, got ${JSON.stringify(state.showNames)}`);
  }
  if (typeof state.showNames === "boolean") options.showNames = state.showNames;
  if (state.chords !== undefined && state.chords !== null) {
    const chords = Number(state.chords);
    if (!Number.isInteger(chords) || chords < 0) {
      throw new Error(`saved "chords" must be a non-negative integer, got ${JSON.stringify(state.chords)}`);
    }
  }
  const s = C.start(options);
  const savedChords = state.chords === undefined || state.chords === null ? null : Number(state.chords);
  return {
    stateVersion,
    // The fields the page saved with Track.state, rounded for display.
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    D: pt(s.D),
    showNames: s.showNames,
    chords: savedChords,
    coreChordsAtStart: s.history.length,
    chordCountMatchesStart: savedChords === s.history.length,
    // A fresh measurement of the same picture by the page's own core.
    reading: reading(C, s),
    note:
      "Track.state saves the four draggable points, the Show names flag and how many old chords remain; it does not save the trail itself, the move count or an explored flag. The core rebuilds a fresh picture from those points, re-solves circle (D,B,C) exactly and with the applet's pixel cut-offs, and reports the direction, angle and power residuals. " +
      `${PQ_NOTE} ${POWER_NOTE} ${TANGENT_NOTE} ${STALE_NOTE}`,
  };
}
