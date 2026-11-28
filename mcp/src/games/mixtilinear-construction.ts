/*
 * run_game_logic actions and saved-position reader for Mixtilinear Construction.
 *
 * The real core is mixtilinear-construction/mixtilinear-construction-core.js,
 * copied into src/generated/cores/ at build time. Every number below comes from
 * that core: through I draw the line perpendicular to AI, meeting AB at D and
 * AC at E; perpendiculars to the sides at D and E meet at K, the centre of the
 * circle tucked into angle A. The page claims r = r_A cos²(alpha/2), and its
 * linked explanation claims AD = AE = bc/p with p = (a+b+c)/2 and DE perpendicular
 * to AI through I. Both are measured here from the construction itself.
 *
 * Two quirks of the applet are reported as well: the inradius and circumradius
 * are averages of three measured distances rather than a single distance, and
 * A' is found by CommonPoint stepping one circle radius from K toward O. The
 * applet's Intersect returns NaN for near-parallel guides, which the page hides.
 * This is the single circle at A — not Ex Mixtilinear (two circles tangent to
 * AK and BC) and not the concurrence or sangaku applets (several circles at
 * once). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { center: Point; radius: number };

interface State {
  A: Point; B: Point; C: Point;
  showNames: boolean; hint1: boolean; hint2: boolean;
}

interface Figure {
  A: Point; B: Point; C: Point;
  circumcircle: Circle; incircle: Circle; mixtilinear: Circle;
  I: Point; O: Point; D: Point; E: Point; K: Point;
  F: Point; G: Point; Ap: Point; M: Point; X: Point;
  throughI: Point; throughD: Point; throughE: Point;
  a: number; b: number; c: number; p: number; alpha: number;
  r: number; rA: number; valid: boolean;
  radiusRatio: number; cos2: number;
  touchAB: number; touchAC: number; expectedTouch: number;
}

interface MixtilinearCore {
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  figure(state: State): Figure;
  position(state: State): State;
  result(state: State): string | null;
  dist(p: Point, q: Point): number;
  distToLine(p: Point, a: Point, b: Point): number;
}

const core = (): MixtilinearCore =>
  cores["mixtilinear-construction"].MixtilinearConstructionCore as unknown as MixtilinearCore;

/* NaN comes from the applet's Intersect quirk; JSON cannot carry it. */
const round = (v: number, digits = 6): number | null =>
  Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const degrees = (rad: number): number | null => round((rad * 180) / Math.PI);
const pt = (p: Point | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y) ? { x: round(p.x)!, y: round(p.y)! } : null;
const close = (x: number, y: number, tol = 1e-6): boolean =>
  Number.isFinite(x) && Number.isFinite(y) &&
  Math.abs(x - y) <= tol * Math.max(1, Math.abs(x), Math.abs(y));

/** A board point as the page saves it ({ x, y }) or as a tutor may type it ([x, y]). */
function readPoint(raw: unknown, label: string, fallback: Point): Point {
  if (raw === undefined || raw === null) return { x: fallback.x, y: fallback.y };
  let x: number, y: number;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
    x = Number(raw[0]); y = Number(raw[1]);
  } else if (typeof raw === "object") {
    const o = raw as Json;
    x = num(o, "x"); y = num(o, "y");
  } else {
    throw new Error(`"${label}" must be [x, y] or { "x": ..., "y": ... }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`"${label}" needs finite numeric x and y`);
  return { x, y };
}

function flag(args: Json, key: string, fallback: boolean): boolean {
  const v = args[key];
  if (v === undefined || v === null) return fallback;
  if (typeof v !== "boolean") throw new Error(`argument "${key}" must be true or false`);
  return v;
}

/** A real core state from optional corners and display switches. */
function readConfig(args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object with optional A, B, C points and display switches");
  }
  const C = core();
  const home = C.start();
  const A = readPoint(args.A, "A", home.A);
  const B = readPoint(args.B, "B", home.B);
  const Cc = readPoint(args.C, "C", home.C);
  const area2 = Math.abs((B.x - A.x) * (Cc.y - A.y) - (B.y - A.y) * (Cc.x - A.x));
  const longest = Math.max(C.dist(A, B), C.dist(B, Cc), C.dist(Cc, A));
  if (longest === 0 || area2 <= 1e-9 * longest * longest) {
    throw new Error('"A", "B" and "C" must be three distinct, non-collinear points');
  }
  // This core's start() reads corners from options.points (not top-level A/B/C).
  return C.start({
    points: { A, B, C: Cc },
    showNames: flag(args, "showNames", home.showNames),
    hint1: flag(args, "hint1", home.hint1),
    hint2: flag(args, "hint2", home.hint2),
  });
}

/** Every measurement the core makes, in plain JSON. */
function reading(C: MixtilinearCore, s: State) {
  const f = C.figure(s);
  const D = pt(f.D), E = pt(f.E), K = pt(f.K), I = pt(f.I), O = pt(f.O);
  const inSamples = [C.distToLine(f.I, s.A, s.B), C.distToLine(f.I, s.B, s.C), C.distToLine(f.I, s.C, s.A)];
  const circumSamples = [C.dist(f.O, s.A), C.dist(f.O, s.B), C.dist(f.O, s.C)];
  const spread = (v: number[]): number | null => {
    if (!v.every(Number.isFinite)) return null;
    return round(Math.max(...v) - Math.min(...v));
  };

  // throughI is the applet's PerpAt(I, A): a point on the line through I
  // perpendicular to AI, so its direction from I is the direction of DE.
  const deDotAi = (f.throughI.x - f.I.x) * (s.A.x - f.I.x) +
    (f.throughI.y - f.I.y) * (s.A.y - f.I.y);
  const iOnDE = C.distToLine(f.I, f.D, f.E);
  const kOnAI = C.distToLine(f.K, s.A, f.I);
  const kd = C.dist(f.K, f.D), ke = C.dist(f.K, f.E);
  const apToO = C.dist(f.Ap, f.O), apToK = C.dist(f.Ap, f.K);
  const radiusHolds = close(f.r, f.rA * f.cos2);
  const chordHolds = close(f.touchAB, f.expectedTouch) && close(f.touchAC, f.expectedTouch);
  const perpHolds = close(deDotAi, 0, 1e-5) && close(iOnDE, 0, 1e-5);
  const centreHolds = close(kOnAI, 0, 1e-5) && close(kd, ke, 1e-5) && close(kd, f.rA, 1e-5);
  const commonPointHolds = close(apToO, f.circumcircle.radius, 1e-5) && close(apToK, f.rA, 1e-5);

  const missing = [
    ["I", f.I], ["O", f.O], ["D", f.D], ["E", f.E], ["K", f.K],
    ["A'", f.Ap], ["M", f.M], ["X", f.X],
  ].filter(([, p]) => !pt(p as Point)).map(([name]) => name as string);

  return {
    valid: !!f.valid,
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    sides: { a: round(f.a), b: round(f.b), c: round(f.c), p: round(f.p) },
    angleA: { radians: round(f.alpha), degrees: degrees(f.alpha) },
    switches: { showNames: s.showNames, hint1: s.hint1, hint2: s.hint2 },
    incenter: I,
    circumcenter: O,
    incircle: {
      center: I,
      radiusAveraged: round(f.r),
      distancesToSides: inSamples.map((v) => round(v)),
      spread: spread(inSamples),
    },
    circumcircle: {
      center: O,
      radiusAveraged: round(f.circumcircle.radius),
      distancesToVertices: circumSamples.map((v) => round(v)),
      spread: spread(circumSamples),
    },
    mixtilinear: {
      center: K, radius: round(f.rA),
      KD: round(kd), KE: round(ke),
      sharedPoint: pt(f.Ap),
      sharedPointToO: round(apToO), sharedPointToK: round(apToK),
    },
    construction: {
      D, E, F: pt(f.F), G: pt(f.G), M: pt(f.M), X: pt(f.X),
      throughI: pt(f.throughI), throughD: pt(f.throughD), throughE: pt(f.throughE),
      dot_DE_AI: round(deDotAi, 9), distance_I_to_DE: round(iOnDE, 9),
      distance_K_to_AI: round(kOnAI, 9),
    },
    claims: {
      radiusFormula: {
        r: round(f.r), rA_times_cos2: round(f.rA * f.cos2),
        r_over_rA: round(f.radiusRatio), cos2: round(f.cos2), holds: radiusHolds,
      },
      chordLengths: {
        AD: round(f.touchAB), AE: round(f.touchAC), bc_over_p: round(f.expectedTouch), holds: chordHolds,
      },
      DE_perpendicular_to_AI_through_I: perpHolds,
      K_on_AI_equidistant_from_D_and_E: centreHolds,
      sharedPointOnBothCircles: commonPointHolds,
    },
    quirks: {
      radiiAreAveragesOfThreeDistances: true,
      sharedPointByCommonPointStep: true,
      nonFiniteConstructionPoints: missing,
      note:
        "The applet averages three distances for each circle radius, and CommonPoint steps one mixtilinear radius from K toward O to locate A'. " +
        "Intersect returns NaN when |determinant| < 1, so near-parallel guides vanish as NaN points rather than blowing up.",
    },
    result: C.result(s),
  };
}

export function actions(): GameActions {
  return {
    construction: {
      describe:
        "Run the real Mixtilinear Construction core for triangle corners A, B, C (each [x, y] or { x, y } on the page's 500 x 400 board, y downward; omit any to use the opening picture). Reports the incenter and circumcenter, the averaged radii, the chord DE through I, the centre K and radius of the circle in angle A, and measured checks of r = r_A cos²(A/2), AD = AE = bc/p, DE perpendicular to AI, and A' from the applet's CommonPoint step. showNames, hint1 and hint2 must be booleans when supplied.",
      args: '{ "A": [169.67, 20], "B": [125, 352], "C": [400, 320], "showNames": true, "hint1": true }',
      run: (args) => {
        const C = core();
        const s = readConfig(args);
        const r = reading(C, s);
        return {
          ...r,
          note: !r.valid
            ? "The core's construction is degenerate: one of its intersections is NaN, so the page would hide the circles. Move a corner apart to open up the triangle."
            : "K lies on AI and is equally far from D and E; DE passes through I at right angles to AI. Both page claims hold here, and A' lies on both the circumcircle and the small circle. This is the circle at A, unlike Ex Mixtilinear's two circles tangent to AK and BC, or the concurrence and sangaku applets' several circles at once.",
        };
      },
    },

    check_claims: {
      describe:
        "Check the page's two formulas across five nearby triangles: an optional A, B, C (each [x, y] or { x, y }; omitted corners use the opening picture) is rebuilt by the real core, then A is nudged by small fractions of BC. For each picture report alpha, r, r_A cos²(alpha/2), AD, AE, bc/p, the DE-perpendicular residual and whether the claims hold; the summary says whether they held in every non-degenerate sample.",
      args: '{ "A": [169.67, 20], "B": [125, 352], "C": [400, 320] }',
      run: (args) => {
        const C = core();
        const s = readConfig(args);
        const scale = C.dist(s.B, s.C);
        const offsets: [string, number, number][] = [
          ["as drawn", 0, 0], ["A right", 0.12, 0], ["A left", -0.12, 0],
          ["A down", 0, 0.12], ["A up", 0, -0.12],
        ];
        const samples = offsets.map(([label, dx, dy]) => {
          const here = C.move(s, { point: "A", x: s.A.x + dx * scale, y: s.A.y + dy * scale });
          if (!here) throw new Error("the core could not move point A");
          const f = C.figure(here);
          const dot = (f.throughI.x - f.I.x) * (here.A.x - f.I.x) +
            (f.throughI.y - f.I.y) * (here.A.y - f.I.y);
          const radiusHolds = close(f.r, f.rA * f.cos2);
          const chordHolds = close(f.touchAB, f.expectedTouch) && close(f.touchAC, f.expectedTouch);
          const perpHolds = close(dot, 0, 1e-5) && close(C.distToLine(f.I, f.D, f.E), 0, 1e-5);
          return {
            label,
            A: pt(here.A),
            angleADegrees: degrees(f.alpha),
            r: round(f.r), rA: round(f.rA), cos2: round(f.cos2),
            rA_times_cos2: round(f.rA * f.cos2),
            radiusResidual: round(f.r - f.rA * f.cos2, 9),
            AD: round(f.touchAB), AE: round(f.touchAC), bc_over_p: round(f.expectedTouch),
            chordResidual: round(Math.max(Math.abs(f.touchAB - f.expectedTouch), Math.abs(f.touchAC - f.expectedTouch)), 9),
            dot_DE_AI: round(dot, 9),
            valid: !!f.valid,
            radiusHolds, chordHolds, perpHolds,
          };
        });
        const usable = samples.filter((x) => x.valid);
        return {
          triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
          samples,
          allHold: usable.length > 0 && usable.every((x) => x.radiusHolds && x.chordHolds && x.perpHolds),
          note:
            "r_A = r / cos²(A/2): widen angle A and the mixtilinear circle grows quickly. The chord through I at right angles to AI meets the sides at D and E with AD = AE = bc/p. Every figure above is recomputed by the same core the page draws with; its radii are averages of three measured distances. This is the single circle at A, not the other mixtilinear applets.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mixtilinear Construction state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Mixtilinear Construction position must be an object");
  }
  const C = core();
  let s: State;
  let savedReadable = true;
  let saved: Json;
  try {
    s = readConfig(state);
    saved = { ...C.position(s) } as Json;
  } catch (err) {
    savedReadable = false;
    s = C.start();
    saved = { ...state };
  }
  const r = reading(C, s);
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    reading: r,
    isIllustration: true,
    note: !savedReadable
      ? "The saved fields could not be read as a triangle, so the core's opening picture was reconstructed; the reading below is of that picture."
      : "Track.state saved A, B, C (board units, y downward) and the showNames, hint1 and hint2 switches. The core rebuilds the incenter, circumcenter, the perpendicular through I, the chord DE, the centre K of the circle in angle A and the point A', then measures the page's formulas. This is an illustration: there is no win or loss.",
  };
}
