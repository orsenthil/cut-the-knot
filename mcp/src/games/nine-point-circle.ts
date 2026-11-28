/*
 * run_game_logic actions and saved-position reader for Nine Point Circle.
 *
 * The real core is nine-point-circle/nine-point-circle-core.js, copied into
 * src/generated/cores/ at build time. It is the elementary, one-triangle
 * picture sent to Bogomolny by Hubert Shutrick: three altitude feet, three
 * side midpoints and three midpoints of H to the vertices all lie on one
 * circle about N. There is no Fermat point here (unlike nine-point-bradley).
 * Every number below is measured by that core; see _shared.ts for the shape
 * of a game module.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Pt = { x: number; y: number };
type Rect = { sides: Pt[][]; diagonals: Pt[][]; accent: Pt[][] };
type Geometry = {
  A: Pt; B: Pt; C: Pt;
  Ha: Pt; Hb: Pt; Hc: Pt;
  H: Pt;
  Ma: Pt; Mb: Pt; Mc: Pt;
  Hma: Pt; Hmb: Pt; Hmc: Pt;
  N: Pt; r: number;
  O: Pt; R: number; nineMid: Pt;
  altitudes: Pt[][];
  rectangles: { Ar: Rect; Br: Rect; Cr: Rect };
  dots: Record<string, Pt>;
  degenerate: boolean;
  circle: { x: number; y: number; r: number };
};
type Residuals = {
  onCircle: number; rectRight: number; rectCenter: number; commonCenter: number;
  rightAtFeet: number; diameter: number; halfCircumradius: number; midOH: number;
} | null;
type State = {
  width: number; height: number;
  A: Pt; B: Pt; C: Pt;
  Ar: boolean; Br: boolean; Cr: boolean; showNames: boolean;
  moves: number; explored: boolean;
};
type Core = {
  VIEW: { width: number; height: number };
  NAMES: string[]; OPTIONS: string[]; RECTANGLES: string[];
  dist(p: Pt, q: Pt): number;
  midpoint(p: Pt, q: Pt): Pt;
  start(options?: Json): State;
  compute(state: State): Geometry;
  residuals(g: Geometry): Residuals;
  result(state: State): string | null;
};

const core = (): Core =>
  cores["nine-point-circle"].NinePointCircleCore as unknown as Core;

const NINE = ["Ma", "Mb", "Mc", "Ha", "Hb", "Hc", "Hma", "Hmb", "Hmc"] as const;

/* The core uses NaN for points that cannot be drawn; JSON cannot carry it. */
function safeNum(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}
function safePoint(p: unknown): Pt | null {
  if (!p || typeof p !== "object") return null;
  const q = p as Json;
  const x = safeNum(q.x);
  const y = safeNum(q.y);
  return x === null || y === null ? null : { x, y };
}
function readPoint(value: unknown, label: string): Pt {
  const p = value as Json;
  if (!p || typeof p !== "object"
    || typeof p.x !== "number" || !Number.isFinite(p.x)
    || typeof p.y !== "number" || !Number.isFinite(p.y)) {
    throw new Error(`${label} must be an object with numeric x and y`);
  }
  return { x: p.x, y: p.y };
}

/** The three corners and options the core starts a drawing from. */
function readState(args: Json): State {
  const C = core();
  const width = num(args, "width", C.VIEW.width);
  const height = num(args, "height", C.VIEW.height);
  if (width <= 0 || height <= 0) throw new Error("width and height must be positive");
  const opts: Json = { width, height };
  for (const name of C.NAMES) {
    if (args[name] !== undefined) opts[name] = readPoint(args[name], name);
  }
  for (const key of C.OPTIONS) {
    if (typeof args[key] === "boolean") opts[key] = args[key];
  }
  return C.start(opts);
}

/** The highlighted rectangle in a saved picture (normally exactly one). */
function highlighted(s: State): string | null {
  return s.Ar ? "Ar" : s.Br ? "Br" : s.Cr ? "Cr" : null;
}

export function actions(): GameActions {
  return {
    nine_points: {
      describe:
        "For triangle ABC (corners as { x, y } in board units, omit any for the opening triangle), verify that the three altitude feet, three side midpoints and three midpoints from the orthocenter to the vertices all lie on one circle, reporting centre N, the mean radius and the largest residual. This is the circle of ABC alone: no Fermat point and no three auxiliary triangles as in nine-point-bradley.",
      args: '{ "A": {"x":163,"y":20}, "B": {"x":20,"y":210}, "C": {"x":360,"y":210} }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const g = C.compute(state);
        const res = C.residuals(g);
        return {
          A: state.A, B: state.B, C: state.C,
          orthocenter: safePoint(g.H),
          center: safePoint(g.N),
          radius: safeNum(g.r),
          points: Object.fromEntries(NINE.map((k) => [k, safePoint(g[k])])),
          distancesFromN: Object.fromEntries(
            NINE.map((k) => [k, safeNum(C.dist(g.N, g[k]))])),
          onCircleMaxResidual: res ? safeNum(res.onCircle) : null,
          degenerate: g.degenerate,
          note: g.degenerate
            ? "A flat or collapsed triangle has no nine-point circle; move the corners apart."
            : "Every one of the nine marked points is the same distance from N, so they are concyclic. The applet takes that radius as the mean of N's distances to Ma, Mb and Mc (which is R/2). Here there is just one triangle: the Fermat point and the three extra nine-point circles belong to nine-point-bradley, not to this applet.",
        };
      },
    },
    proof_checks: {
      describe:
        "Check the elementary proof for the same triangle: the three rectangles Mb-Mc-Hmb-Hmc, Mc-Ma-Hmc-Hma and Ma-Mb-Hma-Hmb have their diagonals bisected at the common centre N, and a right angle at each altitude foot (Thales) puts the feet on the circle with diameters Hma-Ma, Hmb-Mb and Hmc-Mc. Reports each residual plus the applet's mean-radius quirk r = R/2 and N as the midpoint of OH.",
      args: '{ "A": {"x":163,"y":20}, "B": {"x":20,"y":210}, "C": {"x":360,"y":210} }',
      run: (args) => {
        const C = core();
        const state = readState(args);
        const g = C.compute(state);
        const res = C.residuals(g);
        const rectangles = Object.fromEntries(C.RECTANGLES.map((key) => {
          const rect = g.rectangles[key as keyof Geometry["rectangles"]];
          const d1 = rect.diagonals[0];
          const d2 = rect.diagonals[1];
          const c1 = C.midpoint(d1[0], d1[1]);
          const c2 = C.midpoint(d2[0], d2[1]);
          return [key, {
            diagonalMidpoints: [safePoint(c1), safePoint(c2)],
            distanceFromN: safeNum(C.dist(c1, g.N)),
            diagonalsAgree: safeNum(C.dist(c1, c2)),
          }];
        }));
        return {
          A: state.A, B: state.B, C: state.C,
          center: safePoint(g.N),
          radius: safeNum(g.r),
          circumcenter: safePoint(g.O),
          circumradius: safeNum(g.R),
          orthocenter: safePoint(g.H),
          midpointOfOH: safePoint(g.nineMid),
          rectangles,
          residuals: res ? {
            rectangleRightAngles: safeNum(res.rectRight),
            rectangleDiagonalCentres: safeNum(res.rectCenter),
            commonCentreWithN: safeNum(res.commonCenter),
            rightAngleAtEachFoot: safeNum(res.rightAtFeet),
            diametersThroughN: safeNum(res.diameter),
            meanRadiusMinusHalfCircumradius: safeNum(res.halfCircumradius),
            nIsMidpointOfOH: safeNum(res.midOH),
          } : null,
          degenerate: g.degenerate,
          note: g.degenerate
            ? "A flat triangle collapses the rectangles and the circle; move a corner to open it up."
            : "The two diagonals of each rectangle meet at the same point N, so all three rectangles share that centre. Because Hma-Ma is a diameter, Thales' theorem makes the angle at Ha right (and likewise at Hb, Hc), putting the altitude feet on the circle. The applet's radius is the mean of N-Ma, N-Mb and N-Mc, which equals half the circumradius, and N is the midpoint of OH.",
        };
      },
    },
  };
}

/** What the core says about the picture the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  const C = core();
  const here = readState(state);
  here.moves = num(state, "moves", 0);
  here.explored = state.explored === true;
  const g = C.compute(here);
  const res = C.residuals(g);

  return {
    stateVersion,
    width: here.width, height: here.height,
    A: here.A, B: here.B, C: here.C,
    Ar: here.Ar, Br: here.Br, Cr: here.Cr, showNames: here.showNames,
    highlightedRectangle: highlighted(here),
    moves: here.moves,
    explored: here.explored,
    done: C.result(here) === "done",
    center: safePoint(g.N),
    radius: safeNum(g.r),
    orthocenter: safePoint(g.H),
    circumcenter: safePoint(g.O),
    circumradius: safeNum(g.R),
    degenerate: g.degenerate,
    onCircleMaxResidual: res ? safeNum(res.onCircle) : null,
    commonCentreWithN: res ? safeNum(res.commonCenter) : null,
    note: g.degenerate
      ? "The corners are collinear or too close, so the circle cannot be drawn; drag a corner to open up the triangle."
      : `All nine marked points sit on the circle of radius ${g.r.toFixed(2)} about N, whose diagonals-centre is shared by the ${highlighted(here) ?? "unhighlighted"} rectangle; N is the midpoint of OH. No Fermat point is involved here, unlike nine-point-bradley.`,
  };
}
