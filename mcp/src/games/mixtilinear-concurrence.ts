/*
 * run_game_logic actions and saved-position reader for Mixtilinear Concurrence.
 *
 * The real core is mixtilinear-concurrence/mixtilinear-concurrence-core.js,
 * copied into src/generated/cores/ at build time. Drag the corners of triangle
 * ABC and the core builds, at each vertex V, the circle touching the two sides
 * at V and the fixed circle C(O,R) from inside. Its centre is V + t·u on the
 * angle bisector (u a unit vector, half-angle h), so the tangency condition is
 * one quadratic in t; the applet always takes the larger root
 *   t = (−b + sqrt(b² − cos²(h)·c)) / cos²(h).
 * If A', B', C' are the resulting touch points on C(O,R), the page claims that
 * AA', BB', CC' are concurrent at M and that M, O and the incenter I are
 * collinear. Both claims hold to drawing precision whenever all three
 * constructed circles lie inside the fixed circle — even when the corners are
 * outside it — but the always-plus root can instead produce a circle that
 * encloses the fixed circle. Those are not the page's mixtilinear incircles and
 * the two claims then fail (see the outer_root_exception action).
 *
 * This is the concurrence applet, not Ex Mixtilinear (two circles at a point K
 * of BC whose touch-chords meet at the A-excenter) or Mixtilinear Construction
 * (where one mixtilinear incircle touches a side). See _shared.ts for the
 * module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Point = { x: number; y: number };
type Circle = { center: Point; radius: number };
type State = {
  A: Point; B: Point; C: Point; circle: Circle;
  showNames: boolean; showIncircle: boolean; showLine: boolean;
};
type Figure = {
  circle: Circle;
  circles: (Circle | null)[];
  incircle: { center: Point; radius: number };
  touches: (Point | null)[];
  M: Point; M2: Point; M3: Point;
  concurrency: number | null;
  collinearity: number | null;
  allInside: boolean;
};
interface MixtilinearConcurrence {
  start(options?: Json): State;
  move(state: State, m: Json): State | null;
  figure(state: State): Figure;
  result(state: State): null;
  position(state: State): Json;
  dist(p: Point, q: Point): number;
}

const core = (): MixtilinearConcurrence =>
  cores["mixtilinear-concurrence"].MixtilinearConcurrenceCore as unknown as MixtilinearConcurrence;

/** Only printed values are rounded; the core is used at full precision. */
const round = (v: number | null | undefined, digits = 6): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Number(v.toFixed(digits)) : null;
const pt = (p: Point | null | undefined): Point | null =>
  p && Number.isFinite(p.x) && Number.isFinite(p.y)
    ? { x: round(p.x)!, y: round(p.y)! }
    : null;

/** A core point, accepted as { x, y } or [x, y], with finite coordinates. */
function readPoint(raw: unknown, label: string): Point {
  let x = NaN, y = NaN;
  if (Array.isArray(raw)) {
    if (raw.length !== 2) throw new Error(`"${label}" must be [x, y] or { x, y }`);
    [x, y] = [Number(raw[0]), Number(raw[1])];
  } else if (raw !== null && typeof raw === "object") {
    const o = raw as Json;
    [x, y] = [num(o, "x"), num(o, "y")];
  } else {
    throw new Error(`"${label}" must be [x, y] or { x, y }`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(y)) throw new Error(`"${label}" needs finite numeric x and y`);
  return { x, y };
}

function readCircle(raw: unknown, label: string): Circle {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error(`"${label}" must have a center and a positive radius`);
  }
  const o = raw as Json;
  const center = readPoint(o.center, `${label}.center`);
  const radius = num(o, "radius");
  if (!(radius > 0)) throw new Error(`"${label}".radius must be positive`);
  return { center, radius };
}

/** A real core state from optional corners and fixed circle. */
function readState(args: Json): State {
  if (!args || typeof args !== "object" || Array.isArray(args)) {
    throw new Error("arguments must be an object of A, B, C points, a circle and display options");
  }
  const C = core();
  const seed = C.start();
  const A = args.A === undefined || args.A === null ? seed.A : readPoint(args.A, "A");
  const B = args.B === undefined || args.B === null ? seed.B : readPoint(args.B, "B");
  const V = args.C === undefined || args.C === null ? seed.C : readPoint(args.C, "C");
  const circle = args.circle === undefined || args.circle === null ? seed.circle : readCircle(args.circle, "circle");
  if (C.dist(A, B) < 1e-9 || C.dist(B, V) < 1e-9 || C.dist(V, A) < 1e-9) {
    throw new Error('"A", "B" and "C" must be three different points to define the triangle');
  }
  return C.start({
    points: { A, B, C: V },
    circle,
    showNames: args.showNames === undefined ? seed.showNames : args.showNames === true,
    showIncircle: args.showIncircle === undefined ? seed.showIncircle : args.showIncircle === true,
    showLine: args.showLine === undefined ? seed.showLine : args.showLine === true,
  });
}

/** Every measurement the core makes for one picture, in plain JSON. */
function reading(C: MixtilinearConcurrence, s: State) {
  const f = C.figure(s);
  const O = s.circle.center, R = s.circle.radius;
  const tolerance = 1e-6 * Math.max(1, R);
  const circles = f.circles.map((c) => {
    if (!c || !Number.isFinite(c.radius) || c.radius <= 0 || !Number.isFinite(c.center.x)) {
      return {
        center: null, radius: null, insideFixed: null, enclosesFixed: null,
        tangency: "the core could not construct this circle",
      };
    }
    const d = C.dist(c.center, O);
    const inside = c.radius < R && Math.abs(d - (R - c.radius)) <= tolerance;
    const encloses = c.radius > R && Math.abs(d - (c.radius - R)) <= tolerance;
    return {
      center: pt(c.center), radius: round(c.radius),
      insideFixed: inside, enclosesFixed: encloses,
      tangency: inside ? "lies inside the fixed circle"
        : encloses ? "encloses the fixed circle"
          : "neither: not a mixtilinear incircle of the fixed circle",
    };
  });
  const claimsHold = f.allInside && f.concurrency !== null && f.concurrency < 0.01 &&
    f.collinearity !== null && f.collinearity < 0.01;
  return {
    triangle: { A: pt(s.A), B: pt(s.B), C: pt(s.C) },
    fixedCircle: { center: pt(O), radius: round(R) },
    circles,
    touches: { Aprime: pt(f.touches[0]), Bprime: pt(f.touches[1]), Cprime: pt(f.touches[2]) },
    M: pt(f.M), M2: pt(f.M2), M3: pt(f.M3),
    concurrency: round(f.concurrency, 9),
    collinearity: round(f.collinearity, 9),
    incircle: { center: pt(f.incircle.center), radius: round(f.incircle.radius) },
    allInside: f.allInside === true,
    claimsHold,
    display: { showNames: s.showNames, showIncircle: s.showIncircle, showLine: s.showLine },
    result: C.result(s),
  };
}

/** The applet's pinned picture where the always-plus root encloses the circle. */
const OUTER_ROOT = {
  A: { x: 320.71659594774246, y: 205.26943041943014 },
  B: { x: 94.36098823323846, y: 163.1896288599819 },
  C: { x: 166.2869790289551, y: 100.62251904048026 },
  circle: { center: { x: 200, y: 150 }, radius: 21.43646316137165 },
};

export function actions(): GameActions {
  return {
    concurrence: {
      describe:
        "For triangle corners A, B, C (each { x, y } or [x, y] in board coordinates, y downward; omit any to keep the applet's opening picture) and an optional fixed circle { center, radius }, run the real Mixtilinear Concurrence core. Report the three vertex circles, their touch points A', B', C' on the fixed circle, the pairwise line intersections M, M2, M3, the concurrence spread, the distance from M to the O–I line, the incircle, and whether all three circles lie inside the fixed circle. This is the concurrence applet, not Ex Mixtilinear's excenter chords or Mixtilinear Construction's side contact.",
      args: '{ "A": {"x":136.33,"y":30}, "B": {"x":100,"y":240}, "C": {"x":320,"y":240}, "circle": {"center":{"x":200,"y":150},"radius":120} }',
      run: (args) => {
        const C = core();
        const r = reading(C, readState(args));
        const note = r.claimsHold
          ? "With all three circles inside the fixed circle, AA', BB', CC' meet at one point M (M, M2 and M3 agree to drawing precision) and M lies on the line through the fixed circle's centre O and the incenter I. This is a theorem illustration, not a game: the core's result is null."
          : !r.allInside
            ? "The always-plus quadratic root has produced a circle that encloses the fixed circle instead of lying inside it, so these are not the page's mixtilinear incircles and AA', BB', CC' need not meet. Use outer_root_exception for a pinned example."
            : r.concurrency === null || r.collinearity === null
              ? "The core could not draw a finite M (nearly parallel lines or coincident corners), so neither claim can be measured here; move the corners apart."
              : "The three lines and the O–I alignment miss by the small spreads shown, so the page's two claims are not met in this picture; drag to a position where all three circles lie inside the fixed circle.";
        return { ...r, note };
      },
    },

    outer_root_exception: {
      describe:
        "Build the pinned position in which the applet's always-plus quadratic root makes all three vertex circles enclose the fixed circle, and measure how far AA', BB', CC' are from concurrent and M from the O–I line; compare with the applet's opening picture where every circle stays inside and both claims hold. Optional A, B, C and circle arguments test another position instead of the pinned one.",
      args: '{ "A": {"x":320.71659594774246,"y":205.26943041943014}, "B": {"x":94.36098823323846,"y":163.1896288599819}, "C": {"x":166.2869790289551,"y":100.62251904048026}, "circle": {"center":{"x":200,"y":150},"radius":21.43646316137165} }',
      run: (args) => {
        const C = core();
        const supplied = args && typeof args === "object" && Object.keys(args).length > 0;
        const s = supplied
          ? readState(args)
          : C.start({
              points: { A: OUTER_ROOT.A, B: OUTER_ROOT.B, C: OUTER_ROOT.C },
              circle: OUTER_ROOT.circle,
            });
        const r = reading(C, s);
        const inside = reading(C, C.start());
        return {
          position: supplied ? "as supplied" : "pinned outer-root picture from the port check",
          ...r,
          insideComparison: {
            triangle: inside.triangle,
            fixedCircle: inside.fixedCircle,
            allInside: inside.allInside,
            concurrency: inside.concurrency,
            collinearity: inside.collinearity,
            claimsHold: inside.claimsHold,
          },
          note:
            "GetTouchyCircle always takes t = (−b + sqrt(b² − a·c))/a. Here each root gives a circle whose radius exceeds R and whose centre is r − R from O, so the circles contain the fixed circle rather than sitting inside it: AA', BB', CC' are spread by " +
            (r.concurrency === null ? "an unmeasurable amount" : r.concurrency.toFixed(2)) +
            " units and M is " + (r.collinearity === null ? "unmeasurably" : r.collinearity.toFixed(2)) +
            " units off the O–I line. The opening picture keeps all three circles inside, where both claims hold to about 1e-13. This is an illustration: there is no win or loss.",
        };
      },
    },
  };
}

/** Echo the fields Track.state saved and re-measure that picture with the core. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Mixtilinear Concurrence state version ${stateVersion}`);
  if (!state || typeof state !== "object" || Array.isArray(state)) {
    throw new Error("saved Mixtilinear Concurrence position must be an object");
  }
  const C = core();
  let savedReadable = true;
  let s: State;
  let saved: Json;
  try {
    s = readState(state);
    saved = C.position(s);
  } catch (err) {
    savedReadable = false;
    s = C.start();
    saved = { ...state };
  }
  const r = reading(C, s);
  const note = !savedReadable
    ? "The saved fields could not be read as a triangle and a fixed circle, so the core's opening picture was reconstructed; the reading below is of that picture."
    : r.claimsHold
      ? "Track.state saved A, B, C, the fixed circle and the three display checkboxes in board units. The core rebuilds the vertex circles and their touch points A', B', C'; all three circles lie inside the fixed circle, so AA', BB', CC' meet at M and M lies on the O–I line to drawing precision."
      : !r.allInside
        ? "Track.state saved A, B, C, the fixed circle and the three display checkboxes. The always-plus root has made a circle enclose the fixed circle, so these are not the page's mixtilinear incircles and the concurrence and O–I claims need not hold."
        : "Track.state saved A, B, C, the fixed circle and the three display checkboxes; the core's reading of that picture is shown, but the concurrence and O–I claims are not met here.";
  return {
    ...state,
    stateVersion,
    savedReadable,
    saved,
    reading: r,
    isIllustration: true,
    note,
  };
}
