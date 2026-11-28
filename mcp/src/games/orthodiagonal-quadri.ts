/*
 * run_game_logic actions and saved-position reader for Orthodiagonal Quadri.
 *
 * The page (orthodiagonal-quadri/) keeps four handles A, C on the horizontal
 * through a fixed crossing P and B, D on the vertical through it, so AC and BD
 * are always perpendicular. It drops the perpendicular feet X, Y, Z, W from P
 * to the four sides and draws the circle through them; "Show statement" adds
 * the reflections of P in the sides (2*foot - P, a dilation about P) and their
 * circle. The theorem is that the four reflected points are concyclic.
 *
 * This is NOT Orthodiagonal 2: that applet builds squares on the diagonals of
 * a quadrilateral made from two squares and compares areas, with a "GotIt"
 * position. Here there are no squares and no goal -- just one circle and five
 * Show checkboxes. The applet's GeoSDoub.NearestPoint has one kept quirk: a
 * foot is returned as P unchanged when the side's first endpoint is within
 * squared distance 0.1 of P, and in that tiny sliver the circle claim can fail.
 *
 * Everything below calls the real core in orthodiagonal-quadri/ (copied into
 * src/generated/cores/ at build time). See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["orthodiagonal-quadri"].OrthodiagonalQuadriCore;
type Core = ReturnType<typeof core>;
type Point = { x: number; y: number };
type BoardState = {
  P: Point;
  A: Point;
  B: Point;
  C: Point;
  D: Point;
  showNames: boolean;
  showStatement: boolean;
  showPremise: boolean;
  showHint1: boolean;
  showHint2: boolean;
};
// angles() adds these three sums to its object after creating it; the JS
// inference used by allowJs only sees the original literal.
type Angles = ReturnType<Core["angles"]> & {
  firstTriangle: number;
  secondTriangle: number;
  opposite: number;
};

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const deg = (rad: number): number => rad * 180 / Math.PI;
const pt = (p: Point): Point => ({ x: r3(p.x), y: r3(p.y) });
/** Residuals are tiny; keep their size instead of rounding them to zero. */
const sig = (v: number): number | null => (Number.isFinite(v) ? Number(v.toExponential(2)) : null);
const finitePoint = (p: Point): boolean => Number.isFinite(p.x) && Number.isFinite(p.y);

const circleInfo = (c: { center: Point; radius: number }) =>
  finitePoint(c.center) && Number.isFinite(c.radius) && c.radius > 0
    ? { center: pt(c.center), radius: r3(c.radius) }
    : null;

/** A {x, y} point, with both coordinates checked as finite numbers. */
function readPoint(value: unknown, label: string): Point {
  const p = value as Json;
  if (!p || typeof p !== "object" || Array.isArray(p)) {
    throw new Error(`argument "${label}" must be a point with numeric x and y`);
  }
  return { x: num(p, "x"), y: num(p, "y") };
}

/**
 * Restore the page's position. A and C are snapped onto the horizontal through
 * P and B and D onto the vertical through it, exactly as the handles' clamp
 * does, so the diagonals really are perpendicular even for approximate input.
 * The five checkboxes default to off, as on a fresh page.
 */
function readState(C: Core, args: Json): BoardState {
  const seed = C.start();
  const P = args.P !== undefined && args.P !== null ? readPoint(args.P, "P") : seed.P;
  let s: BoardState = {
    P,
    A: seed.A,
    B: seed.B,
    C: seed.C,
    D: seed.D,
    showNames: args.showNames === true,
    showStatement: args.showStatement === true,
    showPremise: args.showPremise === true,
    showHint1: args.showHint1 === true,
    showHint2: args.showHint2 === true,
  };
  for (const name of ["A", "B", "C", "D"] as const) {
    const raw = args[name];
    s = C.withPoint(s, name, raw !== undefined && raw !== null ? readPoint(raw, name) : s[name]) as BoardState;
  }
  return s;
}

/** The four sides with the first endpoint NearestPoint tests for the sliver. */
const SIDES: Array<[side: string, corner: "A" | "B" | "C" | "D", foot: "X" | "Y" | "Z" | "W"]> = [
  ["AB", "A", "X"],
  ["BC", "B", "Y"],
  ["CD", "C", "Z"],
  ["DA", "D", "W"],
];

function slivers(C: Core, s: BoardState) {
  return SIDES.filter(([, corner]) => C.sqDist(s[corner], s.P) < C.NEAR).map(
    ([side, corner, foot]) => ({ side, firstEndpoint: corner, foot, returnedFoot: pt(s[corner]) }));
}

/** Probe a single perpendicular foot, contrasting the core with the true one. */
function nearestProbe(C: Core, p: Point, a: Point, b: Point) {
  const foot = C.nearestPoint(p, a, b);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const denom = dx * dx + dy * dy;
  const t = denom > 0 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / denom : NaN;
  const trueFoot = Number.isFinite(t) ? { x: a.x + dx * t, y: a.y + dy * t } : null;
  return {
    p: pt(p),
    a: pt(a),
    b: pt(b),
    coreFoot: pt(foot),
    coreFootEqualsP: C.dist(foot, p) === 0,
    sliverException: C.sqDist(a, p) < C.NEAR,
    truePerpendicularFoot: trueFoot ? pt(trueFoot) : null,
    footMovedBy: trueFoot && finitePoint(foot) ? r3(C.dist(foot, trueFoot)) : null,
  };
}

export function actions(): GameActions {
  return {
    reflections: {
      describe:
        "For a quadrilateral ABCD whose diagonals cross at right angles at P, drop perpendiculars from P to the four sides to get feet X, Y, Z, W, then double each foot about P to get the reflections of P in those sides. Reports both circles, the relative cyclic defect and whether the reflected circle is exactly the feet circle doubled about P; the claim holds even for a non-convex quadrilateral, but can fail in the NearestPoint sliver. Vertices are snapped onto the cross through P as the page's handles do. Unlike Orthodiagonal 2, this applet makes no area or square claim.",
      args: '{ "P": {"x":250,"y":225}, "A": {"x":105,"y":225}, "B": {"x":250,"y":393}, "C": {"x":333,"y":225}, "D": {"x":250,"y":112}, "showStatement": true }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.config(s);
        const defect = C.cyclicDefect(s);
        const doubledCenter = { x: 2 * g.circle.center.x - s.P.x, y: 2 * g.circle.center.y - s.P.y };
        const doubledMatches = finitePoint(g.circle.center) && finitePoint(g.reflectionCircle.center) &&
          C.dist(g.reflectionCircle.center, doubledCenter) < 1e-6 &&
          Math.abs(g.reflectionCircle.radius - 2 * g.circle.radius) < 1e-6;
        const dot = C.diagonalDot(s);
        return {
          crossing: pt(s.P),
          quadrilateral: { A: pt(s.A), B: pt(s.B), C: pt(s.C), D: pt(s.D) },
          feet: { X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W) },
          reflections: {
            inAB: pt(g.reflections.A),
            inBC: pt(g.reflections.B),
            inCD: pt(g.reflections.C),
            inDA: pt(g.reflections.D),
          },
          feetCircle: circleInfo(g.circle),
          reflectionCircle: circleInfo(g.reflectionCircle),
          reflectionCircleIsFeetCircleDoubled: doubledMatches,
          cyclicDefect: sig(defect),
          concyclic: Number.isFinite(defect) && defect < 1e-8,
          convex: C.convex(s),
          diagonalDot: r3(dot),
          diagonalsPerpendicular: Math.abs(dot) < 1e-9,
          showStatement: s.showStatement,
          note: Number.isFinite(defect) && defect < 1e-8
            ? "The doubled points are the image of the feet under the dilation with centre P and ratio 2, so doubling the feet circle gives exactly their circle; the four points stay on it as the corners slide, even when the quadrilateral is not convex."
            : "Here the feet (or their doubled images) do not define a positive circle -- typically a corner has come within sqrt(0.1) of P and NearestPoint returned P as the foot. Move that corner away from P.",
        };
      },
    },
    feet: {
      describe:
        "The perpendicular feet X, Y, Z, W from P to sides AB, BC, CD, DA form a quadrilateral. Reports its corners and the core's angle facts: the four equalities WAP=WXP, PXY=PBY, YZP=YCP and PZW=PDW (degrees), the two right-triangle sums WAP+PDW and PBY+YCP (each 90 degrees) and the opposite-angle sum WXY+WZY (180 degrees), which make XYZW cyclic. Also flags any side in the NearestPoint sliver, and probes one foot directly if p, a and b are supplied.",
      args: '{ "P": {"x":250,"y":225}, "A": {"x":105,"y":225}, "B": {"x":250,"y":393}, "C": {"x":333,"y":225}, "D": {"x":250,"y":112} }',
      run: (args) => {
        const C = core();
        const s = readState(C, args);
        const g = C.config(s);
        const a = C.angles(s) as Angles;
        const check = (x: number, y: number) => ({
          first: r3(deg(x)), second: r3(deg(y)), equal: Math.abs(x - y) < 1e-9,
        });
        const probe = args.p !== undefined && args.a !== undefined && args.b !== undefined
          ? nearestProbe(C, readPoint(args.p, "p"), readPoint(args.a, "a"), readPoint(args.b, "b"))
          : null;
        return {
          crossing: pt(s.P),
          feet: { X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W) },
          angleEqualities: {
            WAP_equals_WXP: check(a.wap, a.wxp),
            PXY_equals_PBY: check(a.pxy, a.pby),
            YZP_equals_YCP: check(a.yzp, a.ycp),
            PZW_equals_PDW: check(a.pzw, a.pdw),
          },
          sumsDegrees: {
            WAP_plus_PDW: r3(deg(a.firstTriangle)),
            PBY_plus_YCP: r3(deg(a.secondTriangle)),
            WXY_plus_WZY: r3(deg(a.opposite)),
            rightTriangleSumsAre90: Math.abs(a.firstTriangle - Math.PI / 2) < 1e-9 &&
              Math.abs(a.secondTriangle - Math.PI / 2) < 1e-9,
            oppositeAnglesSumTo180: Math.abs(a.opposite - Math.PI) < 1e-9,
          },
          nearestPointSlivers: slivers(C, s),
          nearestPointProbe: probe,
          note:
            "Each foot sees a right angle at P and at the foot, so the four corner, foot and P lie on a circle with diameter to P; equal angles in that circle and the two right triangles at P force the opposite angles of XYZW to total 180 degrees, hence XYZW is cyclic. Outside the tiny sliver this holds for convex and non-convex positions alike.",
        };
      },
    },
  };
}

/** What the core says about the position the page saved with Track.state. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Orthodiagonal Quadri state version ${stateVersion}`);
  const C = core();
  const s = readState(C, state);
  const g = C.config(s);
  const a = C.angles(s) as Angles;
  const defect = C.cyclicDefect(s);
  return {
    stateVersion,
    P: pt(s.P),
    A: pt(s.A),
    B: pt(s.B),
    C: pt(s.C),
    D: pt(s.D),
    showNames: s.showNames,
    showStatement: s.showStatement,
    showPremise: s.showPremise,
    showHint1: s.showHint1,
    showHint2: s.showHint2,
    feet: { X: pt(g.X), Y: pt(g.Y), Z: pt(g.Z), W: pt(g.W) },
    reflections: {
      inAB: pt(g.reflections.A),
      inBC: pt(g.reflections.B),
      inCD: pt(g.reflections.C),
      inDA: pt(g.reflections.D),
    },
    feetCircle: circleInfo(g.circle),
    reflectionCircle: circleInfo(g.reflectionCircle),
    cyclicDefect: sig(defect),
    concyclic: Number.isFinite(defect) && defect < 1e-8,
    convex: C.convex(s),
    diagonalDot: r3(C.diagonalDot(s)),
    oppositeFeetAnglesDegrees: r3(deg(a.opposite)),
    nearestPointSlivers: slivers(C, s),
    note: Number.isFinite(defect) && defect < 1e-8
      ? "The saved quadrilateral has perpendicular diagonals at P; its feet and their doubled reflections lie on one circle, measured with the same construction the page draws."
      : "The saved feet do not define a positive circle -- a corner is in the NearestPoint sliver near P. Move it away on the page.",
  };
}
