/*
 * run_game_logic actions and saved-position reader for Projective Quadri.
 *
 * The real core is projective-quadri/projective-quadri-core.js, copied into
 * src/generated/cores/ at build time. A, B, C, D are the quadrilateral's
 * corners; K, L, M, N ride on AB, BC, CD and DA (DoubLine.CreateMidPoint(t)
 * uses t*first + (1-t)*second). P = AC ∩ BD, K' = PK ∩ CD and its three
 * siblings, E = KM ∩ LN and E' = K'M' ∩ L'N'. The page's claim is that E,
 * P and E' are collinear; a projective send of AB ∩ CD and BC ∩ AD to
 * infinity makes the quadrilateral a parallelogram, where the claim is the
 * half-turn symmetry about P. Every number here comes from that core,
 * including its |det| < 1 parallel cut-off (NaN crossings) and its clamp of
 * a dragged rider to its side segment. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type CornerName = "A" | "B" | "C" | "D";
type RiderName = "K" | "L" | "M" | "N";
type Corners = { A: Pt; B: Pt; C: Pt; D: Pt };
type PointKey = CornerName | RiderName | "P" | "E" | "Ep" | "Kp" | "Lp" | "Mp" | "Np";
type State = Corners & {
  width: number;
  height: number;
  tK: number;
  tL: number;
  tM: number;
  tN: number;
  K: Pt;
  L: Pt;
  M: Pt;
  N: Pt;
  names: boolean;
  moves: number;
  explored: boolean;
};
type Crossings = {
  A: Pt; B: Pt; C: Pt; D: Pt;
  K: Pt; L: Pt; M: Pt; N: Pt;
  P: Pt; E: Pt; Ep: Pt; Kp: Pt; Lp: Pt; Mp: Pt; Np: Pt;
  lineEEp: { a: Pt; b: Pt; nan: boolean };
  nan: Record<string, boolean>;
  NAMES: string[];
};
type Residuals = {
  P: Pt | null; E: Pt | null; Ep: Pt | null;
  Kp: Pt | null; Lp: Pt | null; Mp: Pt | null; Np: Pt | null;
  collinearity: number;
  symmetry: number;
  scale: number;
  valid: boolean;
};
type SideInfo = { first: string; second: string; opposite: string[] };
type Core = {
  WIDTH: number;
  HEIGHT: number;
  PARALLEL_EPS: number;
  EDGE: number;
  CORNERS: string[];
  RIDERS: string[];
  HANDLES: string[];
  NAMES: string[];
  T: Record<string, number>;
  SIDES: Record<string, SideInfo>;
  add(p: Pt, q: Pt): Pt;
  sub(p: Pt, q: Pt): Pt;
  mul(p: Pt, k: number): Pt;
  dot(p: Pt, q: Pt): number;
  cross(p: Pt, q: Pt): number;
  dist(p: Pt, q: Pt): number;
  finite(p: unknown): boolean;
  reflect(p: Pt, centre: Pt): Pt;
  clampPoint(p: Pt, w?: number, h?: number): Pt | null;
  intersect(a: Pt, b: Pt, c: Pt, d: Pt): Pt;
  intersectExact(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null;
  along(p: Pt, q: Pt, t: number): Pt;
  projectParameter(p: Pt, first: Pt, second: Pt): number | null;
  riderParameter(p: Pt, name: string, state: State): number | null;
  riderPoint(p: Pt, name: string, state: State): Pt | null;
  riders(s: State): Record<RiderName, Pt>;
  withRiders(s: State): State;
  startCorners(w?: number, h?: number): Corners;
  start(options?: Json): State;
  compute(s: State): Crossings;
  distanceToLine(p: Pt, a: Pt, b: Pt): number;
  wellConditioned(a: Pt, b: Pt, c: Pt, d: Pt): boolean;
  residuals(s: State): Residuals;
  legalMoves(state: State): Json[];
  move(state: State, m: Json): State | null;
  result(state: State): string | null;
};

const core = (): Core => cores["projective-quadri"].ProjectiveQuadriCore as unknown as Core;

/* The core keeps full precision; only what we print is rounded. */
const TOL = 1e-8;
const CORNER_KEYS: readonly CornerName[] = ["A", "B", "C", "D"];
const RIDER_KEYS: readonly RiderName[] = ["K", "L", "M", "N"];
const PRIME: Record<RiderName, PointKey> = { K: "Kp", L: "Lp", M: "Mp", N: "Np" };
const TKEY: Record<RiderName, "tK" | "tL" | "tM" | "tN"> = { K: "tK", L: "tL", M: "tM", N: "tN" };
const r6 = (v: number): number => (Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN);
const val = (v: number): number | null => (Number.isFinite(v) ? r6(v) : null);
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(3)) : null);
const pt = (p: Pt | null | undefined): { x: number; y: number } | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: r6(p.x), y: r6(p.y) } : null;
const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const asPoint = (v: unknown): Pt | null => {
  if (!isPlain(v)) return null;
  const x = Number(v.x);
  const y = Number(v.y);
  return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
};
const near = (a: number, b: number, tol = TOL): boolean =>
  Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;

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

/** A finite number argument; the page's board supplies the defaults. */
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

function boolArg(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be a boolean`);
  return v;
}

const safeDist = (K: Core, p: Pt, q: Pt): number =>
  K.finite(p) && K.finite(q) ? K.dist(p, q) : Infinity;
const safeLine = (K: Core, p: Pt, a: Pt, b: Pt): number =>
  K.finite(p) && K.finite(a) && K.finite(b) ? K.distanceToLine(p, a, b) : Infinity;
const sigErrors = (m: Record<RiderName, number>) => ({
  K: sig(m.K), L: sig(m.L), M: sig(m.M), N: sig(m.N),
});

/** A real core state, optionally with the four corners moved and four t values set. */
function picture(K: Core, args: Json, cornerDefaults?: Corners): State {
  if (!isPlain(args)) throw new Error("arguments must be an object of corners and rider parameters");
  const width = numArg(args, "width", K.WIDTH);
  const height = numArg(args, "height", K.HEIGHT);
  if (width <= 0 || height <= 0) throw new Error('arguments "width" and "height" must be positive');
  const defaults = cornerDefaults ?? K.startCorners(width, height);
  const opts: Json = { width, height, names: boolArg(args, "names", true) };
  for (const name of CORNER_KEYS) opts[name] = pointArg(args, name, defaults[name]);
  for (const name of RIDER_KEYS) {
    const t = numArg(args, TKEY[name], K.T[name]);
    opts[TKEY[name]] = Math.max(0, Math.min(1, t));
  }
  return K.start(opts);
}

/** Everything the actions and position() say about one quadrilateral. */
function reading(K: Core, s: State) {
  const c = K.compute(s);
  const r = K.residuals(s);
  const scale = r.scale;
  const onOpposite: Record<RiderName, number> = { K: Infinity, L: Infinity, M: Infinity, N: Infinity };
  const cevians: Record<RiderName, number> = { K: Infinity, L: Infinity, M: Infinity, N: Infinity };
  const mirrored: Record<RiderName, number> = { K: Infinity, L: Infinity, M: Infinity, N: Infinity };
  for (const name of RIDER_KEYS) {
    const prime = c[PRIME[name]];
    const opposite = K.SIDES[name].opposite;
    onOpposite[name] = safeLine(K, prime, c[opposite[0] as PointKey], c[opposite[1] as PointKey]) / scale;
    cevians[name] = safeLine(K, c.P, c[name], prime) / scale;
    mirrored[name] = safeDist(K, K.reflect(c[name], c.P), prime) / scale;
  }
  const claims = {
    allCrossingsFinite: Object.values(c.nan).every((v) => !v),
    EOnLinePEp: r.valid && r.collinearity < TOL,
    primePointsOnOppositeSides: RIDER_KEYS.every((name) => onOpposite[name] < TOL),
    ceviansThroughP: RIDER_KEYS.every((name) => cevians[name] < TOL),
  };
  return {
    corners: { A: pt(c.A), B: pt(c.B), C: pt(c.C), D: pt(c.D) },
    riders: { K: pt(c.K), L: pt(c.L), M: pt(c.M), N: pt(c.N) },
    points: {
      P: pt(c.P), E: pt(c.E), Ep: pt(c.Ep),
      Kp: pt(c.Kp), Lp: pt(c.Lp), Mp: pt(c.Mp), Np: pt(c.Np),
    },
    nan: { ...c.nan },
    scale: r6(scale),
    residuals: { collinearity: sig(r.collinearity), symmetry: sig(r.symmetry), valid: r.valid },
    scaledErrors: {
      distanceEToLinePEp: sig(r.collinearity),
      onOppositeSide: sigErrors(onOpposite),
      cevianToP: sigErrors(cevians),
      mirrorAboutP: sigErrors(mirrored),
    },
    claims,
    tolerance: TOL,
    allClaimsHold: Object.values(claims).every(Boolean),
    moves: s.moves,
    explored: s.explored,
    result: K.result(s),
  };
}

const APPLET_CORNERS: Corners = {
  A: { x: 450, y: 300 },
  B: { x: 357, y: 75 },
  C: { x: 71, y: 150 },
  D: { x: 214, y: 375 },
};
const PARALLELOGRAM: Corners = {
  A: { x: 400, y: 100 },
  B: { x: 100, y: 100 },
  C: { x: 100, y: 300 },
  D: { x: 400, y: 300 },
};

export function actions(): GameActions {
  return {
    ep_collinearity: {
      describe:
        "Build the quadrilateral with corners A, B, C, D (defaults to the applet's start; optional tK, tL, tM, tN move K, L, M, N along their sides) and measure the picture with the real core: P = AC ∩ BD, E = KM ∩ LN, the four prime crossings and E' = K'M' ∩ L'N'. The scaled distance from E to line PE' should be zero, so E, P and E' are collinear; the report also checks that each prime point lies on its opposite side and that all four cevians pass through P. Parallel lines are reported as NaN crossings, as in the applet, not hidden.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args);
        return {
          ...reading(K, s),
          note:
            "The core's residuals() re-computes the crossings exactly and divides their errors by the board scale; its symmetry number is the half-turn error and need not vanish for a general quadrilateral, only collinearity must.",
        };
      },
    },

    parallelogram_half_turn: {
      describe:
        "Put the corners into a parallelogram (default A(400,100), B(100,100), C(100,300), D(400,300); optional corners and t values let you test another one) and check with the core that P is the common midpoint of both diagonals. The half-turn about P then sends K to K', L to L', M to M', N to N' and E to E', so E, P, E' are collinear. Any other quadrilateral is reported honestly: its mirror errors need not be zero even though collinearity still holds.",
      args: "{}",
      run: (args) => {
        const K = core();
        const s = picture(K, args, PARALLELOGRAM);
        const base = reading(K, s);
        const c = K.compute(s);
        const scale = Number(base.scale);
        const midAC = K.along(c.A, c.C, 0.5);
        const midBD = K.along(c.B, c.D, 0.5);
        const pMidAC = safeDist(K, c.P, midAC) / scale;
        const pMidBD = safeDist(K, c.P, midBD) / scale;
        const eMirror = safeDist(K, K.reflect(c.E, c.P), c.Ep) / scale;
        const claims = {
          ...base.claims,
          PAtBothDiagonalMidpoints: pMidAC < TOL && pMidBD < TOL,
          halfTurnMatchesPrimePoints: RIDER_KEYS.every((name) => {
            const m = base.scaledErrors.mirrorAboutP[name];
            return m !== null && m < TOL;
          }),
          EIsHalfTurnOfEp: eMirror < TOL,
        };
        return {
          ...base,
          midpoints: { AC: pt(midAC), BD: pt(midBD) },
          scaledMidpointErrors: { AC: sig(pMidAC), BD: sig(pMidBD) },
          scaledEMirrorError: sig(eMirror),
          mirroredE: pt(K.reflect(c.E, c.P)),
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note:
            "A projective transformation sends AB ∩ CD and BC ∩ AD to infinity and turns any quadrilateral into this parallelogram; because straight lines and crossings survive, the collinearity of E, P and E' holds in the original picture too.",
        };
      },
    },

    parallel_and_clamped_riders: {
      describe:
        "Show the applet's honest edge cases with the real core. intersect() returns NaN when two lines are parallel (|det| < 1 in the applet's pixel units) while intersectExact() reports no crossing; clampPoint() keeps a dragged point on the board, riderParameter() clamps its side parameter to [0, 1] and riderPoint() snaps it back to the side. The optional point (default { x: 1000, y: 1000 }) and rider name (default K) choose what to drag.",
      args: '{"point":{"x":1000,"y":1000}}',
      run: (args) => {
        const K = core();
        const point = pointArg(args, "point", { x: 1000, y: 1000 });
        const rider = args.name === undefined || args.name === null ? "K" : String(args.name).toUpperCase();
        if (!K.RIDERS.includes(rider)) {
          throw new Error(`argument "name" must be one of ${K.RIDERS.join(", ")}, got ${JSON.stringify(args.name)}`);
        }
        const a = { x: 10, y: 20 }, b = { x: 110, y: 20 };
        const c = { x: 10, y: 120 }, d = { x: 110, y: 120 };
        const crossing = K.intersect(a, b, c, d);
        const exact = K.intersectExact(a, b, c, d);
        const clamped = K.clampPoint(point, K.WIDTH, K.HEIGHT);
        if (!clamped) throw new Error("the core could not clamp that point");
        const base = K.start();
        const t = K.riderParameter(clamped, rider, base);
        const snapped = K.riderPoint(clamped, rider, base);
        if (t === null || snapped === null) throw new Error("the core could not project that point onto the side");
        const movedRider = K.move(base, { type: "point", name: rider, point });
        const movedCorner = K.move(base, { type: "point", name: "A", point });
        if (!movedRider || !movedCorner) throw new Error("the core refused the drag");
        const claims = {
          parallelCrossingIsNaN: !K.finite(crossing) && exact === null,
          riderParameterInRange: t >= 0 && t <= 1,
          riderSnappedToSide: safeDist(K, snapped, K.along(base[K.SIDES[rider].first as CornerName], base[K.SIDES[rider].second as CornerName], t)) < TOL,
          draggedRiderKeepsItsSide: safeDist(
            K,
            movedRider[rider as RiderName],
            K.riderPoint(point, rider, movedRider) ?? { x: NaN, y: NaN },
          ) < TOL,
          cornerClampedInsideBoard: K.finite(movedCorner.A) && movedCorner.A.x <= K.WIDTH - K.EDGE + 1e-9 && movedCorner.A.y <= K.HEIGHT - 2 - K.EDGE + 1e-9,
        };
        return {
          parallel: {
            lines: [{ a: pt(a), b: pt(b) }, { a: pt(c), b: pt(d) }],
            appletIntersect: pt(crossing),
            exactIntersect: pt(exact),
            nan: !K.finite(crossing),
            determinantCutoff: K.PARALLEL_EPS,
          },
          clamp: {
            input: pt(point),
            clamped: pt(clamped),
            board: { width: K.WIDTH, height: K.HEIGHT, edge: K.EDGE },
            rider,
            parameter: r6(t),
            snapped: pt(snapped),
            movedParameter: r6(movedRider[TKEY[rider as RiderName]]),
            movedPoint: pt(movedRider[rider as RiderName]),
            moves: movedRider.moves,
            result: K.result(movedRider),
          },
          cornerMove: { A: pt(movedCorner.A), moves: movedCorner.moves, result: K.result(movedCorner) },
          claims,
          allClaimsHold: Object.values(claims).every(Boolean),
          note: "In projective geometry a parallel crossing is a point at infinity; the applet's |det| < 1 test reports it as NaN instead. A dragged side point is clamped to the segment, so its t always lands in [0, 1].",
        };
      },
    },

    sweep_quadrilaterals: {
      describe:
        "Re-measure a deterministic spread of quadrilaterals with the core (the applet's start, a parallelogram, then shifted lattice corners) and report how many keep every crossing well conditioned with the scaled E-to-PE' distance below 1e-8. This shows the collinearity claim is not an artefact of one picture; pictures the core skips as ill conditioned are counted, not silently dropped. Optional samples is an integer from 2 to 64 (default 12).",
      args: '{"samples":12}',
      run: (args) => {
        if (!isPlain(args)) throw new Error("arguments must be an object");
        const samples = Math.trunc(numArg(args, "samples", 12));
        if (samples < 2 || samples > 64) {
          throw new Error(`argument "samples" must be an integer from 2 to 64, got ${samples}`);
        }
        const base = APPLET_CORNERS;
        const shapes: { name: string; corners: Corners }[] = [
          { name: "applet start", corners: base },
          { name: "parallelogram", corners: PARALLELOGRAM },
        ];
        for (let i = 2; i < samples; i++) {
          shapes.push({
            name: `lattice ${i}`,
            corners: {
              A: base.A,
              B: base.B,
              C: { x: 40 + ((i * 29) % 200), y: 60 + ((i * 47) % 240) },
              D: base.D,
            },
          });
        }
        let held = 0;
        let worst = 0;
        const skipped: { name: string; collinearity: number | null }[] = [];
        for (const shape of shapes) {
          const r = Kresiduals(shape.corners);
          if (r.valid) {
            held++;
            worst = Math.max(worst, r.collinearity);
          } else {
            skipped.push({ name: shape.name, collinearity: sig(r.collinearity) });
          }
        }
        return {
          samples,
          shapes: shapes.map((s) => s.name),
          held,
          skipped,
          worstCollinearity: sig(worst),
          tolerance: TOL,
          allHold: held === samples,
          note: "Each shape is rebuilt by the core with the applet's starting rider parameters. This small sweep illustrates the page's exhaustive check over lattice and random quadrilaterals; the core's wellConditioned() and exact crossings decide which pictures can be measured.",
        };
      },
    },
  };
}

/** The exact residual for a set of corners at the applet's starting riders. */
function Kresiduals(corners: Corners) {
  const K = core();
  return K.residuals(K.start(corners));
}

/** Echo the fields Track.state saved, then re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Projective Quadri state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("a Projective Quadri position must be an object");
  const K = core();
  const width = numArg(state, "width", K.WIDTH);
  const height = numArg(state, "height", K.HEIGHT);
  if (width <= 0 || height <= 0) throw new Error('saved "width" and "height" must be positive');
  const corners: Corners = {
    A: pointArg(state, "A"),
    B: pointArg(state, "B"),
    C: pointArg(state, "C"),
    D: pointArg(state, "D"),
  };
  const tValues: Record<RiderName, number> = {
    K: Math.max(0, Math.min(1, numArg(state, "tK", K.T.K))),
    L: Math.max(0, Math.min(1, numArg(state, "tL", K.T.L))),
    M: Math.max(0, Math.min(1, numArg(state, "tM", K.T.M))),
    N: Math.max(0, Math.min(1, numArg(state, "tN", K.T.N))),
  };
  const names = boolArg(state, "names", true);
  const moves = Math.trunc(numArg(state, "moves", 0));
  const explored = boolArg(state, "explored", false);
  const base = K.start({
    width,
    height,
    ...corners,
    tK: tValues.K,
    tL: tValues.L,
    tM: tValues.M,
    tN: tValues.N,
    names,
  });
  const s = { ...base, moves, explored };
  const measuring = reading(K, s);
  const savedRiders: Record<RiderName, Pt | null> = {
    K: asPoint(state.K), L: asPoint(state.L), M: asPoint(state.M), N: asPoint(state.N),
  };
  let worstRiderError = 0;
  for (const name of RIDER_KEYS) {
    const saved = savedRiders[name];
    if (saved && K.finite(s[name])) worstRiderError = Math.max(worstRiderError, K.dist(saved, s[name]));
  }
  const c = K.compute(s);
  return {
    stateVersion,
    // The fields the page's render() passes to Track.state.
    width: s.width,
    height: s.height,
    corners: { A: pt(corners.A), B: pt(corners.B), C: pt(corners.C), D: pt(corners.D) },
    ridersParameters: {
      K: r6(tValues.K), L: r6(tValues.L), M: r6(tValues.M), N: r6(tValues.N),
    },
    names: s.names,
    moves: s.moves,
    explored: s.explored,
    savedRiders: {
      K: pt(savedRiders.K), L: pt(savedRiders.L), M: pt(savedRiders.M), N: pt(savedRiders.N),
    },
    reading: {
      ...measuring,
      savedRiders: {
        maxError: sig(worstRiderError),
        agreesWithCore: worstRiderError < TOL,
      },
      note:
        "Track.state saves the board size, four corners, four rider parameters, the Show names checkbox, the move count, the explored flag and the four rider points the page drew. The core rebuilds K, L, M, N from the parameters, then re-measures P, E and E'; savedRiders compares the page's copies of the riders with that rebuild.",
    },
  };
}
