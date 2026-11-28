/*
 * run_game_logic actions and saved-position reader for Orthic Mirror In Circle.
 *
 * The real core (orthic-mirror-in-circle/orthic-mirror-in-circle-core.js,
 * copied into src/generated/cores/ at build time) owns the whole construction:
 * the circle with centre O through P, its vertical diameter CP, the horizontal
 * chords KN (through Q) and ST (through R), V the second crossing of SQ, and
 * X = PV ∩ KN. Everything reported here is measured by that core, including
 * the residual of CT at X, Thales' right angles at V and T, the mirror symmetry
 * of S/T and U/V, the bisector at Q, and its NoDraw guard. The four handles O,
 * P, Q, R slide vertically: the applet fixes their x at 133 and clamps their y
 * to the 400 x 300 board, so a point argument keeps only its y. See _shared.ts
 * for the shape of a game module.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["orthic-mirror-in-circle"].OrthicMirrorInCircleCore;

type Pt = { x: number; y: number };
type Setup = { O: Pt; P: Pt; Q: Pt; R: Pt; showNames: boolean; showHint: boolean };
type Facts = {
  O: Pt; P: Pt; Q: Pt; R: Pt; C: Pt; S: Pt; T: Pt; K: Pt; N: Pt;
  V: Pt; U: Pt; W: Pt; A: Pt; B: Pt;
  circle: { c: Pt; r: number }; circleM: { c: Pt; r: number };
  foot: Pt; atQ: number; X: Pt; noDraw: boolean;
};
type Residuals = {
  kN: number; cT: number; pV: number; axis: number; svQ: number;
  rightCVP: number; rightCTP: number; mirrorST: number; bisect: number; mirrorUT: number;
};

const TOL = 1e-6;
/** Keep tiny errors visible as 3.7e-14 rather than rounding them to zero. */
const exp = (v: number): number => Number(v.toExponential(2));
const round = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : null;
const deg = (radians: number): number | null => round((radians * 180) / Math.PI, 4);
const pt = (p: Pt | null | undefined): [number, number] | null =>
  p ? [round(p.x)!, round(p.y)!] : null;

/** Tool args may be [x, y] or {x, y}; Track.state saves objects. */
function point(value: unknown, key: string): Pt {
  const bad = `"${key}" must be a point [x, y] or {x, y} with finite numbers`;
  let x: unknown, y: unknown;
  if (Array.isArray(value)) {
    if (value.length !== 2) throw new Error(bad);
    [x, y] = value;
  } else if (value && typeof value === "object") {
    const o = value as Json;
    x = o.x; y = o.y;
  } else {
    throw new Error(bad);
  }
  const fx = Number(x), fy = Number(y);
  if (!Number.isFinite(fx) || !Number.isFinite(fy)) throw new Error(bad);
  return { x: fx, y: fy };
}

/** Missing handles fall back to the applet's opening position; core.move clamps them. */
function setup(C: ReturnType<typeof core>, source: Json): Setup {
  let s = C.start() as Setup;
  for (const name of ["O", "P", "Q", "R"] as const) {
    const value = source[name];
    if (value !== undefined && value !== null) {
      s = C.move(s, name, point(value, name)) as Setup;
    }
  }
  for (const name of ["showNames", "showHint"] as const) {
    const value = source[name];
    if (value !== undefined && value !== null) {
      if (typeof value !== "boolean") throw new Error(`"${name}" must be true or false`);
      s = C.option(s, name, value) as Setup;
    }
  }
  return s;
}

/** Explain a null from compute() using the core's own guard and helpers. */
function whyNoDrawing(C: ReturnType<typeof core>, s: Setup): string {
  const circle = { c: s.O, r: C.dist(s.O, s.P) as number };
  const Cend = C.pt(s.O.x, s.O.y + circle.r) as Pt;
  if ((C.dist(s.Q, s.R) as number) < 1) {
    return "Q and R are less than one pixel apart, so the applet sets NoDraw and keeps the last picture.";
  }
  if (!C.between(s.R, s.P, Cend)) {
    return "R lies outside the diameter segment PC, so the applet sets NoDraw and keeps the last picture.";
  }
  // compute() puts the upper of Q and R at Q; then PV ∩ KN must be placeable.
  const swap = s.Q.y > s.R.y;
  const Q = swap ? s.R : s.Q, R = swap ? s.Q : s.R;
  const chord = (p: Pt): [Pt, Pt] | null => {
    const xs = C.lineCircle(p, C.pt(p.x + 200, p.y), circle);
    if (xs.length < 2) return null;
    return xs[0].x <= xs[1].x ? [xs[0], xs[1]] : [xs[1], xs[0]];
  };
  const chordR = chord(R), chordQ = chord(Q);
  if (!chordR || !chordQ) {
    return "a horizontal chord has no two crossings with the circle, so compute() draws nothing.";
  }
  const [S] = chordR;
  const [K, N] = chordQ;
  const V = C.other(C.lineCircle(S, Q, circle), S) as Pt | null;
  if (!V) return "the secant SQ does not reach the circle again, so compute() draws nothing.";
  if (!C.intersect(s.P, V, K, N)) {
    return "PV and KN meet at too shallow an angle (GeoSDoub.Intersect refuses |determinant| < 1), so X is undefined and nothing is drawn.";
  }
  return "a computed point is not finite, so compute() draws nothing.";
}

const GUARD =
  "The applet's NoDraw guard fires when Q and R are less than one pixel apart or when R " +
  "is outside the diameter segment PC; the core also declines a setup where PV and KN meet " +
  "with |determinant| below one pixel (GeoSDoub.Intersect returns NaN). The page then keeps " +
  "the last picture on screen and the status says there is no drawing.";

/** Everything the core can say about one setup, including its NoDraw branch. */
function reading(C: ReturnType<typeof core>, s: Setup) {
  const handles = { O: pt(s.O), P: pt(s.P), Q: pt(s.Q), R: pt(s.R) };
  const options = { showNames: s.showNames, showHint: s.showHint };
  const f = C.compute(s) as Facts | null;
  if (!f) {
    return {
      drawn: false,
      handles, options,
      X: null,
      reason: whyNoDrawing(C, s),
      status: C.describe(s, null) as string,
    };
  }
  const cl = C.claims(f) as Residuals;
  const concurrencyResidual = Math.max(cl.kN, cl.cT, cl.pV, cl.svQ, cl.axis);
  const segMin = Math.min(f.K.x, f.N.x), segMax = Math.max(f.K.x, f.N.x);
  const past = f.X.x > segMax ? f.X.x - segMax : f.X.x < segMin ? segMin - f.X.x : 0;
  const side = past < TOL ? "on the chord KN" : f.X.x > segMax ? "past N" : "past K";

  return {
    drawn: true,
    handles, options,
    circle: { centre: pt(f.circle.c), radius: round(f.circle.r) },
    C: pt(f.C),
    points: {
      Qused: pt(f.Q), Rused: pt(f.R), // compute() swaps Q and R so Q is upper
      S: pt(f.S), T: pt(f.T), K: pt(f.K), N: pt(f.N),
      V: pt(f.V), U: pt(f.U), foot: pt(f.foot),
    },
    X: pt(f.X),
    swappedQR: s.Q.y > s.R.y,
    residuals: {
      kN: exp(cl.kN), cT: exp(cl.cT), pV: exp(cl.pV), svQ: exp(cl.svQ),
      axis: exp(cl.axis), rightCVP: exp(cl.rightCVP), rightCTP: exp(cl.rightCTP),
      mirrorST: exp(cl.mirrorST), mirrorUT: exp(cl.mirrorUT), bisect: exp(cl.bisect),
    },
    concurrent: concurrencyResidual < TOL,
    worstConcurrencyResidual: exp(concurrencyResidual),
    chordLine: {
      side,
      distancePastChordEnd: round(past),
      onChordSegment: past < TOL,
      note:
        "X has the same height as Q and the chord KN, but it need not lie between K and N. " +
        "The claim is about the infinite line through the chord, so even when X is far " +
        "past an endpoint, PV, CT and KN still meet there.",
    },
    rightAnglesDeg: { CVP: deg(C.angle(f.V, f.C, f.P) as number), CTP: deg(C.angle(f.T, f.C, f.P) as number) },
    mirror: {
      S_is_reflection_of_T: cl.mirrorST < TOL,
      UT_equals_VT: cl.mirrorUT < TOL,
      QN_bisects_TQV: cl.bisect < TOL,
      bisectorDifferenceDeg: deg(cl.bisect),
    },
    unusedAppletLeftovers: {
      M: pt(f.circleM.c), circleMRadius: round(f.circleM.r),
      W: pt(f.W), A: pt(f.A), B: pt(f.B),
      note: "The applet computes this extra circle but never draws it; it is kept only to match the original method.",
    },
    status: C.describe(s, f) as string,
  };
}

export function actions(): GameActions {
  return {
    concurrency: {
      describe:
        "For the circle with vertical diameter CP and points Q and R on it (O, P, Q, R as [x, y] or {x, y}; missing ones use the opening position, x is snapped to the diameter and y clamped to the 400 by 300 board): report X = PV ∩ KN, then check that CT passes through the same X. Gives residuals to KN, CT, PV and SV, the right angles at V and T (Thales), the mirror symmetry of S/T and U/V, the angle bisector at Q, and whether X lies on the chord segment or on its extension. If the core sets NoDraw, reports why instead.",
      args: '{ "Q": [133, 130], "R": [133, 200] }',
      run: (args) => {
        const C = core();
        const result = reading(C, setup(C, args));
        return {
          ...result,
          note: result.drawn
            ? "CV and PT are two altitudes of triangle CPX, so the line through X perpendicular to CP is the third altitude. Since QN bisects ∠TQV, Q is its foot, and the chord's line through Q passes through X."
            : "No drawing: the status line keeps the last picture, so there is no concurrency to measure.",
        };
      },
    },
    no_draw_guard: {
      describe:
        "Probe the applet's NoDraw guard with the real core. By default tests the opening position, Q and R coincident, Q and R half a pixel apart, R outside the diameter below C and above P, R at an endpoint where the chord collapses, and a case where PV meets KN too shallowly. Give any of O, P, Q, R ([x, y] or {x, y}) to test one custom setup instead; ungiven handles keep their opening values.",
      args: '{}',
      run: (args) => {
        const C = core();
        const custom = ["O", "P", "Q", "R"].some((key) => args[key] !== undefined && args[key] !== null);
        const cases: { name: string; source: Json }[] = custom
          ? [{ name: "your setup", source: args }]
          : [
              { name: "opening position", source: {} },
              { name: "Q and R coincide", source: { Q: [133, 130], R: [133, 130] } },
              { name: "Q and R half a pixel apart", source: { Q: [133, 130], R: [133, 130.5] } },
              { name: "R below C, outside the diameter", source: { R: [133, 270] } },
              { name: "R above P, outside the diameter", source: { R: [133, 40] } },
              { name: "R at C, chord collapses", source: { R: [133, 250] } },
              { name: "R close to P, shallow crossing", source: { R: [133, 61] } },
            ];
        const probes = cases.map(({ name, source }) => {
          const s = setup(C, source);
          const result = reading(C, s);
          return {
            name,
            handles: result.handles,
            drawn: result.drawn,
            reason: result.drawn ? null : result.reason,
            X: result.X,
            side: result.chordLine ? result.chordLine.side : null,
            status: result.status,
          };
        });
        return {
          probes,
          drawnCount: probes.filter((p) => p.drawn).length,
          guard: GUARD,
          note: "A valid setup always puts X on the line KN even when X is far outside the chord; an invalid one draws nothing, so no position should be inferred from the stale picture.",
        };
      },
    },
  };
}

/** The fields the page saved with Track.state, plus the core's reading of them. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) {
    throw new Error(`unsupported OrthicMirrorInCircle state version ${stateVersion}`);
  }
  const C = core();
  const result = reading(C, setup(C, state));
  return {
    stateVersion,
    ...result,
    note: result.drawn
      ? "This is the saved illustration: the four handles, the two checkbox flags and the construction the core rebuilds from them. There is no win or loss; exploring it is recorded as done."
      : "The saved handles set NoDraw, so the page is showing its last valid picture; the core rebuilds nothing from this position.",
  };
}
