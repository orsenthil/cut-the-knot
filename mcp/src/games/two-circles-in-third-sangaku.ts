/*
 * run_game_logic actions and saved-position reader for Two Circles In
 * Third Sangaku.
 *
 * The real core is two-circles-in-third-sangaku/two-circles-in-third-sangaku-core.js,
 * copied into src/generated/cores/ at build time; every radius, ratio and
 * derived point below is measured by it. Coordinates are the page's
 * 480 x 320 board, with y growing downwards (screen coordinates).
 *
 * A big circle C with centre V meets a horizontal chord in E and F. X is a
 * point of the chord. On opposite sides of the chord, two circles touch the
 * chord at X and touch C from inside: the upper circle (radius a) and the
 * lower circle (radius b). With R the radius of C, d = V.y - E.y the signed
 * distance from V to the chord and p = V.x - X.x, the core computes
 * a = (R^2 - p^2 - d^2) / 2(R + d) and b = (R^2 - p^2 - d^2) / 2(R - d), so
 * a/b = (R - d)/(R + d): the shared numerator cancels p, and the ratio does
 * not depend on where X sits on the chord. P and Q are the far ends of the
 * small diameters through X, R and S (the core's Rp and Sp) are the top and
 * bottom of C, M and N are the tangency points with C, T = PR meet QS lies
 * on the chord, and X is the orthocentre of RST. This is a demonstration:
 * pressing "Check the ratio" marks a measurable picture explored (the
 * core's result "done"), but there is no win or loss. See _shared.ts for
 * the module shape.
 */

import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Circle = { x: number; y: number; radius: number };
type Derived = {
  R: number; F: Pt;
  upper: Circle | null; lower: Circle | null;
  P: Pt; Q: Pt; Rp: Pt; Sp: Pt; T: Pt; M: Pt; N: Pt; W: Pt;
};
type State = {
  width: number; height: number;
  V: Pt; E: Pt; X: Pt; distX: number;
  showNames: boolean; showHint: boolean; checked: boolean; drags: number;
  derived: Derived | null; noDraw: boolean; valid: boolean;
};
type Measure = {
  R: number; d: number; p: number; a: number; b: number;
  ratio: number; predicted: number; residual: number; numerator: number;
  T: Pt; M: Pt; N: Pt; W: Pt; P: Pt; Q: Pt; Rp: Pt; Sp: Pt;
  chordY: number; tOnChord: boolean; holds: boolean; noDraw: boolean;
};
type Core = {
  start(options?: {
    width?: number; height?: number; show?: boolean;
    showNames?: boolean; showHint?: boolean;
  }): State;
  recompute(state: State): State;
  withPoint(state: State, name: string, point: Pt): State;
  measure(state: State): Measure;
  checkClaim(state: State): State;
  result(state: State): string | null;
  dist(a: Pt, b: Pt): number;
  legalMoves(state: State): string[];
};

const core = (): Core =>
  (
    cores as unknown as Record<string, { TwoCirclesInThirdSangakuCore: Core }>
  )["two-circles-in-third-sangaku"].TwoCirclesInThirdSangakuCore;

const DEMO =
  "This is a demonstration, so there is no win or loss; checking a measurable picture marks it explored (result \"done\").";

const round = (v: number | null | undefined, digits = 6): number | null =>
  v !== null && v !== undefined && Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const pt = (p: Pt | null | undefined): Pt | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x)!, y: round(p.y)! } : null;
const finitePt = (p: Pt | null | undefined): p is Pt =>
  !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
const circ = (c: Circle | null | undefined) =>
  c && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.radius)
    ? { centre: { x: round(c.x)!, y: round(c.y)! }, radius: round(c.radius) }
    : null;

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

/** A point as the page saves it ({x, y}) or as a short [x, y] argument. */
function readPoint(raw: unknown, label: string, fallback?: Pt): Pt {
  if ((raw === undefined || raw === null) && fallback) return { ...fallback };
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

function readPositive(raw: unknown, label: string, fallback: number): number {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw === "boolean" || typeof raw === "object") {
    throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(`${label} must be a positive number, got ${JSON.stringify(raw)}`);
  }
  return n;
}

function readBool(raw: unknown, label: string, fallback: boolean): boolean {
  if (raw === undefined || raw === null) return fallback;
  if (typeof raw !== "boolean") {
    throw new Error(`${label} must be a boolean, got ${JSON.stringify(raw)}`);
  }
  return raw;
}

function distRaw(C: Core, a: Pt | null | undefined, b: Pt | null | undefined): number | null {
  return finitePt(a) && finitePt(b) ? C.dist(a, b) : null;
}

/** Angle at `at` between the rays to a and b, from points the core derived. */
function angleAt(C: Core, at: Pt, a: Pt, b: Pt) {
  const la = distRaw(C, at, a), lb = distRaw(C, at, b);
  if (la === null || lb === null || la === 0 || lb === 0) {
    return { degrees: null as number | null, cos: null as number | null, isRight: null as boolean | null };
  }
  const dot = (a.x - at.x) * (b.x - at.x) + (a.y - at.y) * (b.y - at.y);
  const cos = Math.min(1, Math.max(-1, dot / (la * lb)));
  return { degrees: round(Math.acos(cos) * 180 / Math.PI), cos: round(cos, 9), isRight: Math.abs(cos) < 1e-6 };
}

type Reading = ReturnType<typeof reading>;

/** One measure() call, shaped for the model; no stale picture when noDraw. */
function reading(C: Core, s: State) {
  const m = C.measure(s);
  const der = s.derived;
  const valid = s.valid === true && m.noDraw === false && !!der?.upper && !!der?.lower;
  const Rraw = valid ? m.R : C.dist(s.V, s.E);
  const dRaw = m.d, pRaw = m.p;
  const numeratorRaw = valid ? m.numerator : Rraw * Rraw - pRaw * pRaw - dRaw * dRaw;

  const upper = valid ? circ(der!.upper) : null;
  const lower = valid ? circ(der!.lower) : null;
  const P = valid ? der!.P : null, Q = valid ? der!.Q : null;
  const Rp = valid ? der!.Rp : null, Sp = valid ? der!.Sp : null;
  const M = valid ? der!.M : null, N = valid ? der!.N : null;
  const T = valid ? der!.T : null, W = valid ? der!.W : null;
  const F = valid ? der!.F : null;

  const PX = distRaw(C, P, s.X), QX = distRaw(C, Q, s.X);
  const RW = distRaw(C, Rp, W), SW = distRaw(C, Sp, W);
  const TX = distRaw(C, T, s.X), TW = distRaw(C, T, W);
  const pxOverQx = PX !== null && QX !== null && QX > 0 ? PX / QX : null;
  const rwOverSw = RW !== null && SW !== null && SW > 0 ? RW / SW : null;
  const VM = distRaw(C, s.V, M), VN = distRaw(C, s.V, N);
  const vUpper = distRaw(C, s.V, der?.upper ?? null);
  const vLower = distRaw(C, s.V, der?.lower ?? null);

  let reason: string | null = null;
  if (!valid) {
    reason = Rraw < 1
      ? `|VE| = ${round(Rraw)} is under 1, so the big circle has (almost) no radius to draw.`
      : `X is outside the big circle (p^2 + d^2 = ${round(pRaw * pRaw + dRaw * dRaw)} is not below R^2 = ${round(Rraw * Rraw)}), so a radius comes out negative and the applet draws nothing.`;
  }

  return {
    valid,
    noDraw: !valid,
    reason,
    checked: s.checked === true,
    result: C.result(s),
    finished: C.result(s) === "done",
    points: { V: pt(s.V), E: pt(s.E), X: pt(s.X) },
    chord: { E: pt(s.E), F: pt(F), chordY: round(s.E.y), lengthEF: round(distRaw(C, s.E, F)) },
    bigCircle: { centre: pt(s.V), radius: round(Rraw) },
    upperCircle: upper,
    lowerCircle: lower,
    radii: { a: valid ? round(m.a) : null, b: valid ? round(m.b) : null },
    R: round(Rraw), d: round(dRaw), p: round(pRaw),
    a: valid ? round(m.a) : null,
    b: valid ? round(m.b) : null,
    upperRadius: valid ? round(m.a) : null,
    lowerRadius: valid ? round(m.b) : null,
    sharedNumerator: round(numeratorRaw),
    ratio: valid ? round(m.ratio, 9) : null,
    predictedRatio: valid ? round(m.predicted, 9) : null,
    residual: valid ? round(m.residual, 12) : null,
    holds: valid ? m.holds : false,
    tOnChord: valid ? m.tOnChord : false,
    geometry: {
      P: pt(P), Q: pt(Q),
      topOfBigCircle: pt(Rp), bottomOfBigCircle: pt(Sp),
      tangencyUpper: pt(M), tangencyLower: pt(N),
      T: pt(T), W: pt(W),
      tOnChord: valid ? m.tOnChord : false,
      rightAngles: valid && finitePt(M) && finitePt(P) && finitePt(N) && finitePt(Q)
        ? { atM_angleXMP: angleAt(C, M!, s.X, P!), atN_angleXNQ: angleAt(C, N!, s.X, Q!) }
        : {
            atM_angleXMP: { degrees: null, cos: null, isRight: null },
            atN_angleXNQ: { degrees: null, cos: null, isRight: null },
          },
      similarTriangles: {
        PX: round(PX), QX: round(QX), RW: round(RW), SW: round(SW),
        TX: round(TX), TW: round(TW),
        PXoverQX: round(pxOverQx, 9), RWoverSW: round(rwOverSw, 9),
        agree: pxOverQx !== null && rwOverSw !== null ? Math.abs(pxOverQx - rwOverSw) < 1e-7 : null,
      },
      tangency: {
        VM: round(VM), VN: round(VN),
        onBigCircle: valid && VM !== null && VN !== null
          ? Math.abs(VM - Rraw) < 1e-6 && Math.abs(VN - Rraw) < 1e-6
          : null,
        VtoUpperCentre: round(vUpper), VtoLowerCentre: round(vLower),
        upperCentreResidual: valid && vUpper !== null ? round(Math.abs(vUpper - (Rraw - m.a)), 9) : null,
        lowerCentreResidual: valid && vLower !== null ? round(Math.abs(vLower - (Rraw - m.b)), 9) : null,
      },
    },
    derived: valid && der ? {
      R: round(der.R), F: pt(der.F), upper: circ(der.upper), lower: circ(der.lower),
      P: pt(der.P), Q: pt(der.Q), Rp: pt(der.Rp), Sp: pt(der.Sp),
      T: pt(der.T), M: pt(der.M), N: pt(der.N), W: pt(der.W),
    } : null,
  };
}

function ratioNote(r: Reading): string {
  if (!r.valid) {
    return `No small circles are drawn here. ${r.reason} ` +
      "The radii below are therefore null rather than the stale picture the core keeps when it cannot draw. " +
      "Slide X back onto the chord segment inside the big circle (p^2 + d^2 < R^2) and the two circles reappear. " + DEMO;
  }
  const tLine = r.geometry.T
    ? `T = (${r.geometry.T.x}, ${r.geometry.T.y}) lies on the chord (tOnChord = ${r.tOnChord}), and X is the orthocentre of RST.`
    : "T is missing here because X sits under V, so the lines PR and QS coincide and the applet's intersection test returns nothing; slide X slightly and T returns. The ratio is unaffected.";
  return (
    `R = ${r.R}, the signed distance d = V.y - E.y = ${r.d} (screen y grows downwards) and the sideways offset p = V.x - X.x = ${r.p}. ` +
    `The upper radius is a = ${r.a} and the lower radius b = ${r.b}, so a/b = ${r.ratio}; the prediction (R - d)/(R + d) is ${r.predictedRatio} ` +
    `(residual ${r.residual}, holds = ${r.holds}). Both radii share the numerator R^2 - p^2 - d^2 = ${r.sharedNumerator}: ` +
    "when the radii are divided, p — the only thing that depends on where X sits — cancels, so sliding X grows and shrinks both circles " +
    "without changing their ratio, while moving the chord (changing d or R) does change it. " +
    `The far diameter ends are P and Q, the top and bottom of the big circle, and the tangencies with it are M and N; ` +
    `PX/QX = ${r.geometry.similarTriangles.PXoverQX} and RW/SW = ${r.geometry.similarTriangles.RWoverSW} (agree = ${r.geometry.similarTriangles.agree}), ` +
    `the second proof by similar triangles. ${tLine} ` + DEMO
  );
}

/**
 * Start at the applet's opening picture and drag V, E and X, in that order,
 * exactly as the page's handles do: dragging E lifts X with the chord, and
 * dragging X snaps its y back to E.y, so any y given for X is ignored.
 */
function buildState(C: Core, args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error('arguments must be an object with optional V, E and X points ([x, y] or { x, y }) and optional width, height, showNames, showHint');
  }
  const width = readPositive(args.width, 'argument "width"', 480);
  const height = readPositive(args.height, 'argument "height"', 320);
  let s = C.start({
    width, height,
    showNames: readBool(args.showNames, 'argument "showNames"', false),
    showHint: readBool(args.showHint, 'argument "showHint"', false),
  });
  for (const name of ["V", "E", "X"] as const) {
    const v = args[name];
    if (v !== undefined && v !== null) s = C.withPoint(s, name, readPoint(v, `argument "${name}"`, s[name]));
  }
  return s;
}

function readFractions(args: Json): number[] {
  if (args.fractions === undefined || args.fractions === null) return [0.1, 0.3, 0.5, 0.7, 0.9];
  if (!Array.isArray(args.fractions)) {
    throw new Error(`argument "fractions" must be an array of numbers between 0 and 1, got ${JSON.stringify(args.fractions)}`);
  }
  if (args.fractions.length === 0 || args.fractions.length > 21) {
    throw new Error('argument "fractions" must contain between 1 and 21 positions');
  }
  return args.fractions.map((raw, i) => {
    if (typeof raw === "boolean" || raw === null || typeof raw === "object") {
      throw new Error(`argument "fractions[${i}]" must be a number strictly between 0 and 1, got ${JSON.stringify(raw)}`);
    }
    const t = Number(raw);
    if (!Number.isFinite(t) || t <= 0 || t >= 1) {
      throw new Error(`argument "fractions[${i}]" must be a number strictly between 0 and 1, got ${JSON.stringify(raw)}`);
    }
    return t;
  });
}

export function actions(): GameActions {
  return {
    measure_ratio: {
      describe:
        "For V (centre of the big circle), E (one end of a horizontal chord) and X (where the two small circles touch the chord) as [x, y] or {x, y} in the page's 480 x 320 board with y down — omit a point for the opening picture, width/height may be overridden, and following the page's drags E lifts X with the chord while X's given y is snapped to it — run the real core and report R = |VE|, d = V.y - E.y, p = V.x - X.x, the upper and lower radii a and b, a/b against the predicted (R - d)/(R + d) with residual and shared numerator R^2 - p^2 - d^2, plus F, P, Q, the top and bottom of the big circle, tangencies M and N, T = PR meet QS, W, whether T lies on the chord, the right angles at M and N, tangency distances and the similar-triangle ratios PX/QX and RW/SW, then check the claim as the page's button does. X outside the big circle, or |VE| under 1, returns valid:false with null radii instead of the stale picture the core keeps.",
      args: '{"V":[240,160],"E":[144,120],"X":[192,120]}',
      run: (args) => {
        const C = core();
        const s = buildState(C, args);
        const r = reading(C, s);
        const checkedState = C.checkClaim(s);
        return {
          ...r,
          checked: checkedState.checked === true,
          result: C.result(checkedState),
          finished: C.result(checkedState) === "done",
          note: ratioNote(r),
        };
      },
    },

    sweep_x: {
      describe:
        "Slide X along a fixed chord and watch the invariant: for V and E as in measure_ratio (width/height optional; any X argument is ignored, and V and E must form a drawable chord), place X at each fraction t (0 < t < 1, default [0.1, 0.3, 0.5, 0.7, 0.9]) of the way from E to the chord's other end F, run the real core each time, and report a, b, a/b, the predicted (R - d)/(R + d), residual, holds, T and whether it lies on the chord, with the spread of the ratios over all positions. The radii change as X slides but a/b stays at the value fixed by R and d alone, even at the fraction putting X under V where T disappears because PR and QS coincide.",
      args: '{"V":[240,160],"E":[144,120],"fractions":[0.1,0.3,0.7,0.9]}',
      run: (args) => {
        const C = core();
        if (!args || typeof args !== "object" || Array.isArray(args)) {
          throw new Error('arguments must be an object with optional V and E points ([x, y] or { x, y }) and optional fractions, width and height');
        }
        const fractions = readFractions(args);
        const width = readPositive(args.width, 'argument "width"', 480);
        const height = readPositive(args.height, 'argument "height"', 320);
        let base = C.start({ width, height });
        for (const name of ["V", "E"] as const) {
          const v = args[name];
          if (v !== undefined && v !== null) base = C.withPoint(base, name, readPoint(v, `argument "${name}"`, base[name]));
        }
        // X under V is a drawable starting point on the (new) chord and
        // gives the core the chord's other end F without assuming it here.
        const centreState = C.withPoint(base, "X", { x: base.V.x, y: base.E.y });
        if (!centreState.valid || !centreState.derived || !finitePt(centreState.derived.F)) {
          throw new Error(
            "V and E must form a drawable big circle and chord (|VE| at least 1, E not at the very top or bottom of the circle): " +
            "with these V and E the core cannot draw the chord, so there is no segment for X to slide along.",
          );
        }
        const F = centreState.derived.F;
        const baseMeasure = C.measure(centreState);
        const positions = fractions.map((t) => {
          const x = base.E.x + t * (F.x - base.E.x);
          const st = C.withPoint(centreState, "X", { x, y: base.E.y });
          const r = reading(C, st);
          return {
            fraction: round(t, 9),
            X: r.points.X,
            valid: r.valid,
            a: r.a, b: r.b,
            upperRadius: r.upperRadius, lowerRadius: r.lowerRadius,
            ratio: r.ratio, predictedRatio: r.predictedRatio,
            residual: r.residual, holds: r.holds,
            T: r.geometry.T, tOnChord: r.tOnChord,
          };
        });
        const ratios = positions
          .map((p) => p.ratio)
          .filter((v): v is number => v !== null);
        const spread = ratios.length ? Math.max(...ratios) - Math.min(...ratios) : null;
        const allHold = positions.length > 0 && positions.every((p) => p.valid && p.holds);
        return {
          V: pt(base.V), E: pt(base.E),
          width, height,
          chord: { E: pt(base.E), F: pt(F), chordY: round(base.E.y), lengthEF: round(C.dist(base.E, F)) },
          R: round(baseMeasure.R), d: round(baseMeasure.d),
          predictedRatio: round(baseMeasure.predicted, 9),
          positions,
          ratioSpread: round(spread, 12),
          allHold,
          note:
            `With this chord fixed, R = ${round(baseMeasure.R)} and d = ${round(baseMeasure.d)}, so (R - d)/(R + d) = ${round(baseMeasure.predicted, 9)}. ` +
            `As X slides from E to F the radii a and b grow and shrink (the shared numerator R^2 - p^2 - d^2 shrinks towards the ends), ` +
            `yet a/b stays put: the spread of the measured ratios is ${round(spread, 12)} and every position holds = ${allHold}. ` +
            "Only p depends on X, and p cancels when the two radii are divided. " +
            "A position with X under V has no T (PR and QS coincide there), which the applet also shows; it does not affect the ratio. " +
            "Move E (or V) to change d or R and the constant ratio itself changes. " + DEMO,
        };
      },
    },
  };
}

/** Echo the saved core state, then re-measure it with the very same core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported Two Circles In Third Sangaku state version ${stateVersion} (expected 1)`);
  }
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Two Circles In Third Sangaku position must be an object holding the V, E and X points saved by the page");
  }
  const C = core();
  const V = readPoint(state.V, "saved V");
  const E = readPoint(state.E, "saved E");
  const X = readPoint(state.X, "saved X");
  if (Math.abs(X.y - E.y) > 1e-6) {
    throw new Error(
      `saved X must lie on the chord (X.y = E.y), got X = (${X.x}, ${X.y}) and E = (${E.x}, ${E.y}); ` +
      "the page keeps X on the chord, so this state was not saved by it",
    );
  }
  const width = readPositive(state.width, 'saved "width"', 480);
  const height = readPositive(state.height, 'saved "height"', 320);
  const showNames = readBool(state.showNames, 'saved "showNames"', false);
  const showHint = readBool(state.showHint, 'saved "showHint"', false);
  const checked = readBool(state.checked, 'saved "checked"', false);
  let drags = 0;
  if (state.drags !== undefined && state.drags !== null) {
    if (typeof state.drags === "boolean" || typeof state.drags === "object") {
      throw new Error(`saved "drags" must be a non-negative number, got ${JSON.stringify(state.drags)}`);
    }
    const n = Number(state.drags);
    if (!Number.isFinite(n) || n < 0) {
      throw new Error(`saved "drags" must be a non-negative number, got ${JSON.stringify(state.drags)}`);
    }
    drags = Math.trunc(n);
  }
  let distX = (V.x + E.x) / 2;
  if (state.distX !== undefined && state.distX !== null) {
    distX = coord(state.distX, 'saved "distX"');
  }
  const seed = C.start({ width, height, showNames, showHint });
  const rebuilt = C.recompute({ ...seed, V, E, X, distX, checked, drags });
  const r = reading(C, rebuilt);
  return {
    ...state,
    stateVersion,
    saved: {
      width, height,
      V: pt(V), E: pt(E), X: pt(X), distX: round(distX),
      showNames, showHint, checked, drags,
    },
    width, height, distX: round(distX),
    V: pt(V), E: pt(E), X: pt(X),
    showNames, showHint,
    checked: rebuilt.checked === true,
    drags: rebuilt.drags,
    valid: r.valid,
    noDraw: r.noDraw,
    result: r.result,
    finished: r.finished,
    points: r.points,
    chord: r.chord,
    bigCircle: r.bigCircle,
    upperCircle: r.upperCircle,
    lowerCircle: r.lowerCircle,
    radii: r.radii,
    R: r.R, d: r.d, p: r.p,
    a: r.a, b: r.b,
    upperRadius: r.upperRadius, lowerRadius: r.lowerRadius,
    sharedNumerator: r.sharedNumerator,
    ratio: r.ratio, predictedRatio: r.predictedRatio, residual: r.residual,
    holds: r.holds, tOnChord: r.tOnChord,
    geometry: r.geometry,
    derived: r.derived,
    note:
      "Track.state saved the page's whole core state (V, E, X on the 480 x 320 board, the display flags, drags and the derived picture); " +
      "it is rebuilt here with the same core's recompute, so the reading is from the saved points, not from the saved derived values. " +
      ratioNote(r),
  };
}
